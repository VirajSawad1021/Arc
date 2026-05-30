/**
 * Notion HTTP API helper — no external package required.
 * Docs: https://developers.notion.com/reference/intro
 *
 * Required env vars:
 *   NOTION_TOKEN          — integration secret (ntn_...)
 *   NOTION_DEFAULT_PARENT — page ID where new pages are created
 */

const NOTION_API = 'https://api.notion.com/v1';
const NOTION_VERSION = '2022-06-28';

function notionHeaders() {
  const token = process.env.NOTION_TOKEN;
  if (!token) throw new Error('NOTION_TOKEN not set');
  return {
    Authorization: `Bearer ${token}`,
    'Notion-Version': NOTION_VERSION,
    'Content-Type': 'application/json',
  };
}

/** Parse **bold** text into Notion rich_text array with bold annotations */
function parseRichText(text: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const parts: any[] = [];
  const regex = /\*\*(.+?)\*\*/g;
  let lastIndex = 0;
  let match;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', text: { content: text.slice(lastIndex, match.index) } });
    }
    parts.push({ type: 'text', text: { content: match[1] }, annotations: { bold: true } });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    parts.push({ type: 'text', text: { content: text.slice(lastIndex) } });
  }
  return parts.length ? parts : [{ type: 'text', text: { content: text } }];
}

/** Convert markdown string into Notion block objects (heading, list, paragraph) */
function markdownToBlocks(content: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const blocks: any[] = [];
  for (const rawLine of content.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('### ')) {
      blocks.push({ object: 'block', type: 'heading_3', heading_3: { rich_text: parseRichText(line.slice(4)) } });
    } else if (line.startsWith('## ')) {
      blocks.push({ object: 'block', type: 'heading_2', heading_2: { rich_text: parseRichText(line.slice(3)) } });
    } else if (line.startsWith('# ')) {
      blocks.push({ object: 'block', type: 'heading_1', heading_1: { rich_text: parseRichText(line.slice(2)) } });
    } else if (/^\d+\.\s/.test(line)) {
      blocks.push({ object: 'block', type: 'numbered_list_item', numbered_list_item: { rich_text: parseRichText(line.replace(/^\d+\.\s+/, '')) } });
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      blocks.push({ object: 'block', type: 'bulleted_list_item', bulleted_list_item: { rich_text: parseRichText(line.slice(2)) } });
    } else {
      blocks.push({ object: 'block', type: 'paragraph', paragraph: { rich_text: parseRichText(line) } });
    }
  }
  return blocks;
}

// ---------------------------------------------------------------------------
// Create a new page under the default parent
// ---------------------------------------------------------------------------
export async function createNotionPage(
  title: string,
  content: string,
  emoji = '📄',
): Promise<{ id: string; url: string }> {
  const parentId = process.env.NOTION_DEFAULT_PARENT;
  if (!parentId) throw new Error('NOTION_DEFAULT_PARENT not set');

  const body = {
    parent: { page_id: parentId },
    icon: { type: 'emoji', emoji },
    properties: {
      title: {
        title: [{ type: 'text', text: { content: title } }],
      },
    },
    children: markdownToBlocks(content),
  };

  const res = await fetch(`${NOTION_API}/pages`, {
    method: 'POST',
    headers: notionHeaders(),
    body: JSON.stringify(body),
  });

  if (!res.ok) throw new Error(`Notion create error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return { id: data.id, url: data.url };
}

// ---------------------------------------------------------------------------
// Append blocks to an existing page
// ---------------------------------------------------------------------------
export async function appendToNotionPage(
  pageId: string,
  content: string,
): Promise<void> {
  const res = await fetch(`${NOTION_API}/blocks/${pageId}/children`, {
    method: 'PATCH',
    headers: notionHeaders(),
    body: JSON.stringify({ children: markdownToBlocks(content) }),
  });
  if (!res.ok) throw new Error(`Notion append error ${res.status}: ${await res.text()}`);
}

// ---------------------------------------------------------------------------
// Search pages in the workspace
// ---------------------------------------------------------------------------
export interface NotionSearchResult {
  id: string;
  title: string;
  url: string;
  lastEdited: string;
}

export async function searchNotionPages(query: string): Promise<NotionSearchResult[]> {
  const res = await fetch(`${NOTION_API}/search`, {
    method: 'POST',
    headers: notionHeaders(),
    body: JSON.stringify({ query, filter: { property: 'object', value: 'page' } }),
  });
  if (!res.ok) throw new Error(`Notion search error ${res.status}: ${await res.text()}`);
  const data = await res.json();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data.results ?? []).map((p: any) => ({
    id: p.id,
    title:
      p.properties?.title?.title?.[0]?.plain_text ??
      p.properties?.Name?.title?.[0]?.plain_text ??
      'Untitled',
    url: p.url,
    lastEdited: p.last_edited_time,
  }));
}

/** Whether Notion is configured */
export function isNotionConfigured(): boolean {
  return !!(process.env.NOTION_TOKEN && process.env.NOTION_DEFAULT_PARENT);
}

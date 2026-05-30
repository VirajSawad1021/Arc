/**
 * Google Docs REST API helper.
 * Creates Google Docs with proper heading + bold formatting parsed from markdown.
 *
 * Required: Google OAuth token with scopes
 *   https://www.googleapis.com/auth/documents
 *   https://www.googleapis.com/auth/drive.file
 */

import { getGoogleAccessToken, hasScope } from '@/lib/googleAuth';

const DOCS_API  = 'https://docs.googleapis.com/v1/documents';
const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';

export interface GoogleDocResult {
  id: string;
  url: string;
}

// ---------------------------------------------------------------------------
// Markdown parser helpers
// ---------------------------------------------------------------------------

/** Strip **bold** markers from a line and return clean text + bold char ranges */
function parseBoldSegments(text: string): {
  clean: string;
  bolds: { start: number; end: number }[];
} {
  const bolds: { start: number; end: number }[] = [];
  let clean = '';
  const regex = /\*\*(.+?)\*\*/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    clean += text.slice(lastIdx, match.index);
    const start = clean.length;
    clean += match[1];
    bolds.push({ start, end: clean.length });
    lastIdx = match.index + match[0].length;
  }
  clean += text.slice(lastIdx);
  return { clean, bolds };
}

/** Parse a markdown line into { displayText, namedStyle?, isBullet } */
function parseLine(rawLine: string): {
  displayText: string;
  namedStyle: string | null;
  isBullet: boolean;
} {
  const line = rawLine.trimEnd();
  if (line.startsWith('### '))  return { displayText: line.slice(4), namedStyle: 'HEADING_3', isBullet: false };
  if (line.startsWith('## '))   return { displayText: line.slice(3), namedStyle: 'HEADING_2', isBullet: false };
  if (line.startsWith('# '))    return { displayText: line.slice(2), namedStyle: 'HEADING_1', isBullet: false };
  if (line.startsWith('- ') || line.startsWith('* ')) return { displayText: line.slice(2), namedStyle: null, isBullet: true };
  return { displayText: line, namedStyle: null, isBullet: false };
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

/**
 * Create a new Google Doc with markdown-aware formatting:
 * - # / ## / ### headings → HEADING_1 / HEADING_2 / HEADING_3
 * - **bold** text → bold character style
 * - - / * bullets → bullet prefix (Docs API doesn't support bullet_list natively via REST)
 * - numbered lists kept as-is
 */
export async function createGoogleDoc(
  title: string,
  content: string,
): Promise<GoogleDocResult> {
  const token = await getGoogleAccessToken();
  const authHeader = { Authorization: `Bearer ${token}` };

  // Step 1 — create the empty document
  const createRes = await fetch(DOCS_API, {
    method: 'POST',
    headers: { ...authHeader, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  });
  if (!createRes.ok) {
    throw new Error(`Docs create error ${createRes.status}: ${await createRes.text()}`);
  }
  const doc = await createRes.json();
  const docId: string = doc.documentId;

  // Step 2 — build batchUpdate requests from markdown
  if (!content.trim()) {
    return { id: docId, url: `https://docs.google.com/document/d/${docId}/edit` };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const requests: Record<string, any>[] = [];
  let currentIndex = 1; // Docs indexes start at 1

  const lines = content.split('\n');
  for (const rawLine of lines) {
    if (!rawLine.trim()) {
      requests.push({ insertText: { location: { index: currentIndex }, text: '\n' } });
      currentIndex += 1;
      continue;
    }

    const { displayText, namedStyle } = parseLine(rawLine);
    const { clean, bolds } = parseBoldSegments(displayText);
    const text = clean + '\n';

    // Insert the line text
    requests.push({ insertText: { location: { index: currentIndex }, text } });

    // Apply heading style (only on the text portion, not the trailing newline)
    if (namedStyle) {
      requests.push({
        updateParagraphStyle: {
          range: { startIndex: currentIndex, endIndex: currentIndex + text.length },
          paragraphStyle: { namedStyleType: namedStyle },
          fields: 'namedStyleType',
        },
      });
    }

    // Apply bold on matching char ranges
    for (const b of bolds) {
      requests.push({
        updateTextStyle: {
          range: { startIndex: currentIndex + b.start, endIndex: currentIndex + b.end },
          textStyle: { bold: true },
          fields: 'bold',
        },
      });
    }

    currentIndex += text.length;
  }

  const updateRes = await fetch(`${DOCS_API}/${docId}:batchUpdate`, {
    method: 'POST',
    headers: { ...authHeader, 'Content-Type': 'application/json' },
    body: JSON.stringify({ requests }),
  });
  if (!updateRes.ok) {
    console.error(`Docs batchUpdate error ${updateRes.status}: ${await updateRes.text()}`);
  }

  return {
    id: docId,
    url: `https://docs.google.com/document/d/${docId}/edit`,
  };
}

/**
 * List recent Google Docs (max 10).
 */
export async function listRecentDocs(
  max = 10,
): Promise<{ id: string; name: string; url: string }[]> {
  const token = await getGoogleAccessToken();
  const params = new URLSearchParams({
    q: "mimeType='application/vnd.google-apps.document' and trashed=false",
    orderBy: 'modifiedTime desc',
    pageSize: String(max),
    fields: 'files(id,name)',
  });

  const res = await fetch(`${DRIVE_API}?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Drive list error ${res.status}: ${await res.text()}`);

  const data = await res.json();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data.files ?? []).map((f: any) => ({
    id: f.id,
    name: f.name,
    url: `https://docs.google.com/document/d/${f.id}/edit`,
  }));
}

/** Returns true if the stored Google token has the Documents scope. */
export function isDocsConfigured(): boolean {
  return hasScope('documents');
}

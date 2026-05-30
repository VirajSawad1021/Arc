/**
 * Serper.dev — Google Search API wrapper.
 * Used by the Research Agent to surface real papers, labs, and opportunities.
 * Docs: https://serper.dev/
 */

export interface SerperResult {
  title: string;
  link: string;
  snippet: string;
  position: number;
}

export interface SerperResponse {
  organic: SerperResult[];
  answerBox?: { answer?: string; snippet?: string };
  knowledgeGraph?: { title?: string; description?: string };
}

/**
 * Search the web via Serper.
 * Returns up to `limit` organic results.
 */
export async function webSearch(
  query: string,
  limit = 5,
): Promise<SerperResult[]> {
  const apiKey = process.env.SERPER_API_KEY;
  if (!apiKey) throw new Error('SERPER_API_KEY not set');

  const res = await fetch('https://google.serper.dev/search', {
    method: 'POST',
    headers: {
      'X-API-KEY': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ q: query, num: limit }),
  });

  if (!res.ok) throw new Error(`Serper error ${res.status}: ${await res.text()}`);

  const data: SerperResponse = await res.json();
  return (data.organic ?? []).slice(0, limit);
}

/**
 * Format search results as a compact markdown block
 * suitable for injection into an LLM context window.
 */
export function formatResultsForLLM(results: SerperResult[]): string {
  if (!results.length) return 'No search results found.';
  return results
    .map((r, i) => `${i + 1}. **${r.title}**\n   ${r.snippet}\n   Source: ${r.link}`)
    .join('\n\n');
}

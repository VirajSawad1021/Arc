/**
 * Firecrawl REST API helper.
 * Scrapes a URL and returns clean markdown content.
 *
 * Required env var:
 *   FIRECRAWL_API_KEY — API key from firecrawl.dev
 *
 * Docs: https://docs.firecrawl.dev/api-reference/endpoint/scrape
 */

const FIRECRAWL_API = 'https://api.firecrawl.dev/v1';

export interface ScrapeResult {
  url: string;
  title: string;
  markdown: string;
}

export async function scrapeUrl(url: string): Promise<ScrapeResult> {
  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (!apiKey) throw new Error('FIRECRAWL_API_KEY not configured');

  const res = await fetch(`${FIRECRAWL_API}/scrape`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ url, formats: ['markdown'] }),
  });

  if (!res.ok) throw new Error(`Firecrawl scrape error ${res.status}: ${await res.text()}`);

  const data = await res.json();
  return {
    url,
    title: data?.data?.metadata?.title ?? data?.data?.metadata?.ogTitle ?? url,
    markdown: data?.data?.markdown ?? '',
  };
}

export function isFirecrawlConfigured(): boolean {
  return !!process.env.FIRECRAWL_API_KEY;
}

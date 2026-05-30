/**
 * GET /api/integrations/search?q=<query>&limit=5
 * Web search via Serper. Used by Research Agent and Academic Research page.
 */
import { NextRequest } from 'next/server';
import { webSearch } from '@/lib/serper';
import { ok, err } from '@/lib/api';

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q');
  if (!q) return err('Missing ?q= query parameter');

  const limit = Math.min(Number(req.nextUrl.searchParams.get('limit') ?? '5'), 10);

  if (!process.env.SERPER_API_KEY) return err('SERPER_API_KEY not configured', 503);

  try {
    const results = await webSearch(q, limit);
    return ok({ query: q, results });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Search failed', 500);
  }
}

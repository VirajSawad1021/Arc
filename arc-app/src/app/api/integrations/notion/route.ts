/**
 * /api/integrations/notion
 *
 * POST { title, content, emoji? }  → create a new Notion page, returns { id, url }
 * GET  ?q=<query>                  → search pages in the workspace
 */
import { NextRequest } from 'next/server';
import { createNotionPage, searchNotionPages, isNotionConfigured } from '@/lib/notion';
import { ok, err } from '@/lib/api';

export async function POST(req: NextRequest) {
  if (!isNotionConfigured()) return err('Notion not configured', 503);

  const body = await req.json().catch(() => null);
  if (!body?.title || !body?.content) {
    return err('Expected { title: string, content: string, emoji?: string }');
  }

  try {
    const page = await createNotionPage(body.title, body.content, body.emoji);
    return ok(page);
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Notion create failed', 500);
  }
}

export async function GET(req: NextRequest) {
  if (!isNotionConfigured()) return err('Notion not configured', 503);

  const q = req.nextUrl.searchParams.get('q') ?? '';

  try {
    const pages = await searchNotionPages(q);
    return ok({ pages });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Notion search failed', 500);
  }
}

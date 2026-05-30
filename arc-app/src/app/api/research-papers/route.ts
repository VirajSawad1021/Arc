import { NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { ok, err } from '@/lib/api';
import { isSupabaseConfigured } from '@/lib/supabaseUser';

function getService() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}

/** GET /api/research-papers — list saved papers for the current user */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return ok([] as object[]);
  }
  const supabase = getService();
  const { data, error } = await supabase
    .from('research_papers')
    .select('id, title, abstract, authors, venue, year, url, status, tags, saved_at')
    .order('saved_at', { ascending: false })
    .limit(50);

  if (error) return err(error.message, 500 as never);
  return ok(data ?? []);
}

/** POST /api/research-papers — save a new paper */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body?.title) return err('title is required');

  if (!isSupabaseConfigured()) {
    return ok({ id: `local-${Date.now()}`, ...body }, 201);
  }

  const supabase = getService();
  const { data, error } = await supabase
    .from('research_papers')
    .insert({
      title:    body.title,
      abstract: body.abstract ?? null,
      authors:  body.authors ?? null,
      venue:    body.venue ?? null,
      year:     body.year ?? null,
      url:      body.url ?? null,
      status:   body.status ?? 'saved',
      tags:     Array.isArray(body.tags) ? body.tags : [],
    })
    .select()
    .single();

  if (error) return err(error.message, 500 as never);
  return ok(data, 201);
}

/** DELETE /api/research-papers?id=... — remove a paper */
export async function DELETE(req: NextRequest) {
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return err('id is required');

  if (!isSupabaseConfigured()) return ok({ deleted: true });

  const supabase = getService();
  const { error } = await supabase.from('research_papers').delete().eq('id', id);
  if (error) return err(error.message, 500 as never);
  return ok({ deleted: true });
}

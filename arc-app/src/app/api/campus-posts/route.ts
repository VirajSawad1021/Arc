import { NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { ok, err } from '@/lib/api';

function getServiceSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}

/** GET /api/campus-posts — list posts from Supabase */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type');

  const supabase = getServiceSupabase();
  let query = supabase
    .from('campus_posts')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  if (type) query = query.eq('type', type);

  const { data, error } = await query;
  if (error) return err(error.message, 500 as any);
  return ok(data ?? []);
}

/** POST /api/campus-posts — create a new post in Supabase */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || !body.type || !body.content) {
    return err('type and content are required');
  }

  const supabase = getServiceSupabase();
  const { data, error } = await supabase
    .from('campus_posts')
    .insert({
      type:         body.type,
      author_name:  body.authorName  ?? body.author_name  ?? 'Anonymous',
      author_role:  body.authorRole  ?? body.author_role  ?? 'Student',
      content:      body.content,
      tags:         body.tags ?? [],
      likes:        0,
      agent_posted: body.agentPosted ?? body.agent_posted ?? false,
      user_id:      body.user_id ?? null,
    })
    .select()
    .single();

  if (error) return err(error.message, 500 as any);
  return ok(data, 201);
}

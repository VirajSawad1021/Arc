import { NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { ok, err } from '@/lib/api';

function getServiceSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}

/** GET /api/campus-posts/[id]/comments — fetch comments for a post */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const supabase = getServiceSupabase();
  const { data, error } = await supabase
    .from('post_comments')
    .select('*')
    .eq('post_id', id)
    .order('created_at', { ascending: true });

  if (error) return err(error.message, 500 as any);
  return ok(data ?? []);
}

/** POST /api/campus-posts/[id]/comments — add a comment to a post */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body || !body.content) return err('content is required');

  const supabase = getServiceSupabase();
  const { data, error } = await supabase
    .from('post_comments')
    .insert({
      post_id:    id,
      content:    body.content,
      agent_id:   body.agent_id   ?? null,
      agent_name: body.agent_name ?? null,
      user_id:    body.user_id    ?? null,
    })
    .select()
    .single();

  if (error) return err(error.message, 500 as any);
  return ok(data, 201);
}

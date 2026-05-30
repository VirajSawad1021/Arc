import { NextRequest } from 'next/server';
import { opportunityStore } from '@/lib/store';
import { ok, err } from '@/lib/api';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import { isSupabaseConfigured, getAuthUserId } from '@/lib/supabaseUser';

/**
 * GET /api/opportunities/[id] — fetch a single opportunity
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!id) return err('Missing id');

  if (!isSupabaseConfigured()) {
    const found = opportunityStore.get().find(o => o.id === id);
    if (!found) return err('Not found', 404);
    return ok(found);
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('opportunities')
    .select('*')
    .eq('id', id)
    .single();

  if (error) return err(error.message, 500);
  if (!data) return err('Not found', 404);
  return ok(data);
}

/**
 * PATCH /api/opportunities/[id] — update saved/status
 * Body: { saved?: boolean; status?: 'open'|'applied'|'closed' }
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!id) return err('Missing id');

  const body = await req.json().catch(() => ({}));

  const userId = isSupabaseConfigured() ? await getAuthUserId() : null;
  if (!userId) {
    const prev = opportunityStore.get().find(o => o.id === id);
    if (!prev) return err('Not found', 404);
    const updated = { ...prev, ...body };
    opportunityStore.update(id, updated);
    return ok(updated);
  }

  const supabase = await createServerSupabaseClient();

  // Upsert saved_opportunities for save/unsave action
  if (typeof body.saved === 'boolean') {
    if (body.saved) {
      await supabase.from('saved_opportunities').upsert({ user_id: userId, opportunity_id: id }, { onConflict: 'user_id,opportunity_id' });
    } else {
      await supabase.from('saved_opportunities').delete().eq('user_id', userId).eq('opportunity_id', id);
    }
  }

  // Update status on the opportunity row itself (owner only)
  if (body.status) {
    const { error } = await supabase
      .from('opportunities')
      .update({ status: body.status })
      .eq('id', id);
    if (error) return err(error.message, 500);
  }

  const { data } = await supabase.from('opportunities').select('*').eq('id', id).single();
  return ok(data ?? { id });
}

/**
 * DELETE /api/opportunities/[id] — remove an opportunity (owner only)
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!id) return err('Missing id');

  const userId = isSupabaseConfigured() ? await getAuthUserId() : null;
  if (!userId) {
    opportunityStore.remove(id);
    return ok({ deleted: true, source: 'mock' });
  }

  const supabase = await createServerSupabaseClient();

  const { error } = await supabase
    .from('opportunities')
    .delete()
    .eq('id', id)
    .eq('posted_by', userId);   // only the poster can delete

  if (error) return err(error.message, 500);
  return ok({ deleted: true });
}

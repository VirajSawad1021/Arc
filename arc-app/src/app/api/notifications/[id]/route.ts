import { NextRequest } from 'next/server';
import { ok, err } from '@/lib/api';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import { isSupabaseConfigured, getAuthUserId } from '@/lib/supabaseUser';

/** DELETE /api/notifications/[id] — delete a single notification */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!id) return err('Missing notification id');

  const userId = isSupabaseConfigured() ? await getAuthUserId() : null;
  if (!userId) {
    return ok({ deleted: true, source: 'mock' });
  }

  const supabase = await createServerSupabaseClient();

  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);

  if (error) return err(error.message, 500);

  return ok({ deleted: true });
}

/** PATCH /api/notifications/[id] — mark a single notification read */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!id) return err('Missing notification id');

  const userId = isSupabaseConfigured() ? await getAuthUserId() : null;
  if (!userId) {
    return ok({ updated: true, source: 'mock' });
  }

  const supabase = await createServerSupabaseClient();

  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('id', id)
    .eq('user_id', userId);

  if (error) return err(error.message, 500);

  return ok({ updated: true });
}

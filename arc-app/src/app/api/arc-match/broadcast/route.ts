import { NextRequest } from 'next/server';
import { ok, err } from '@/lib/api';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import { isSupabaseConfigured, getAuthUserId } from '@/lib/supabaseUser';

/**
 * POST /api/arc-match/broadcast
 * Body: profileSnapshot (any profile fields)
 *
 * Writes an orbit_signals record for ARC MATCH visibility.
 * Called by useProfileBroadcast in demo/API mode.
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));

  const userId = isSupabaseConfigured() ? await getAuthUserId() : null;
  if (!userId) {
    return ok({ broadcast: true, source: 'demo', ts: new Date().toISOString() });
  }

  const supabase = await createServerSupabaseClient();

  const { error: upsertErr } = await supabase
    .from('orbit_signals')
    .upsert({
      user_id: userId,
      signal_type: 'arc_match_broadcast',
      payload: { ...body, broadcast_at: new Date().toISOString() },
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id,signal_type' });

  if (upsertErr) {
    console.warn('[arc-match/broadcast] error:', upsertErr.message);
    return ok({ broadcast: true, source: 'fallback', ts: new Date().toISOString() });
  }

  return ok({ broadcast: true, source: 'supabase', ts: new Date().toISOString() });
}

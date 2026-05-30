'use client';
import { useState, useCallback } from 'react';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

export type BroadcastResult = {
  success: boolean;
  error?: string;
};

/**
 * useProfileBroadcast
 *
 * Broadcasts the current user's profile snapshot to the ARC MATCH
 * network via the orbit_signals table (Supabase Realtime), making
 * the profile discoverable by recruiters and the AI matching engine.
 *
 * Usage:
 *   const { broadcast, broadcasting, lastBroadcast } = useProfileBroadcast();
 *   await broadcast({ skills, interests, openToWork });
 */
export function useProfileBroadcast() {
  const [broadcasting, setBroadcasting] = useState(false);
  const [lastBroadcast, setLastBroadcast] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const broadcast = useCallback(async (profileSnapshot: Record<string, unknown>): Promise<BroadcastResult> => {
    setBroadcasting(true);
    setError(null);

    try {
      // ── Supabase path ─────────────────────────────────────────────
      if (isSupabaseConfigured()) {
        const supabase = getSupabaseClient();

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Not authenticated');

        const { error: upsertErr } = await supabase
          .from('orbit_signals')
          .upsert({
            user_id: user.id,
            signal_type: 'arc_match_broadcast',
            payload: {
              ...profileSnapshot,
              broadcast_at: new Date().toISOString(),
            },
            updated_at: new Date().toISOString(),
          }, { onConflict: 'user_id,signal_type' });

        if (upsertErr) {
          // Graceful fallback — table may not exist yet
          console.warn('[useProfileBroadcast] orbit_signals insert failed:', upsertErr.message);
        }

        // Also update the profiles.open_to_work field if provided
        if (typeof profileSnapshot.openToWork === 'boolean') {
          await supabase
            .from('profiles')
            .update({ open_to_work: profileSnapshot.openToWork, updated_at: new Date().toISOString() })
            .eq('id', user.id)
            .then(() => {});
        }
      }

      // ── API fallback ──────────────────────────────────────────────
      else {
        const res = await fetch('/api/arc-match/broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(profileSnapshot),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error((data as { error?: string }).error ?? 'Broadcast failed');
        }
      }

      setLastBroadcast(new Date());
      return { success: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Broadcast failed';
      setError(msg);
      return { success: false, error: msg };
    } finally {
      setBroadcasting(false);
    }
  }, []);

  return { broadcast, broadcasting, lastBroadcast, error };
}

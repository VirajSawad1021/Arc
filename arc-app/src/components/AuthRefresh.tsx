/**
 * AuthRefresh — invisible client component mounted in the root layout.
 *
 * Listens to supabase.auth.onAuthStateChange and proactively refreshes the
 * session whenever a TOKEN_REFRESHED or SIGNED_IN event fires, or when the
 * access token is within 5 minutes of expiry.
 *
 * This works alongside the server-side middleware cookie refresh to keep the
 * client JWT in sync without requiring a full page reload.
 */
'use client';

import { useEffect, useRef } from 'react';
import { getSupabaseClient } from '@/lib/supabase';

const REFRESH_THRESHOLD_S = 5 * 60; // refresh if <5 min left

export default function AuthRefresh() {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = getSupabaseClient();

    const scheduleRefresh = (expiresAt: number | undefined) => {
      if (!expiresAt) return;
      if (timerRef.current) clearTimeout(timerRef.current);

      const nowS = Math.floor(Date.now() / 1000);
      const secLeft = expiresAt - nowS;
      const delay = Math.max((secLeft - REFRESH_THRESHOLD_S) * 1000, 0);

      timerRef.current = setTimeout(async () => {
        try {
          await supabase.auth.refreshSession();
        } catch {
          // silent — middleware will handle it on next navigation
        }
      }, delay);
    };

    // React to auth events
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        scheduleRefresh(session?.expires_at);
      }
      if (event === 'SIGNED_OUT') {
        if (timerRef.current) clearTimeout(timerRef.current);
      }
    });

    // Bootstrap: check current session on mount
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) scheduleRefresh(session.expires_at);
    });

    return () => {
      subscription.unsubscribe();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return null;
}

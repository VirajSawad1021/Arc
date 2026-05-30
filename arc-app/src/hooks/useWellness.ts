/**
 * useWellness — subscribes to a user's wellness state in real time.
 *
 * Reads from `wellness_snapshots` table (or falls back to the Redis
 * cache exposed via `/api/wellness`).
 *
 * Returns:
 *   burnoutScore  0..1
 *   stressLevel   0..1
 *   advice        string — latest Wellness Agent message
 *   loading       boolean
 */
'use client';

import { useEffect, useState } from 'react';
import { getSupabaseClient } from '@/lib/supabase';
import { useUser } from '@/hooks/useUser';

export interface WellnessSnapshot {
  burnout_score: number;
  stress_level: number;
  advice: string;
  updated_at: string;
}

const DEFAULT: WellnessSnapshot = {
  burnout_score: 0.3,
  stress_level: 0.3,
  advice: '',
  updated_at: '',
};

export function useWellness() {
  const { id: userId } = useUser() as { id?: string };
  const [data, setData]     = useState<WellnessSnapshot>(DEFAULT);
  const [loading, setLoading] = useState(true);

  // Fetch initial snapshot via REST
  useEffect(() => {
    if (!userId) { setLoading(false); return; }

    fetch(`/api/wellness?user_id=${userId}`)
      .then(r => r.json())
      .then(res => {
        if (res?.data) setData(res.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [userId]);

  // Subscribe to Supabase Realtime updates on wellness_snapshots
  useEffect(() => {
    if (!userId) return;
    const supabase = getSupabaseClient();
    const channel = supabase
      .channel(`wellness_${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'wellness_snapshots',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          setData(payload.new as WellnessSnapshot);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'wellness_snapshots',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          setData(payload.new as WellnessSnapshot);
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [userId]);

  return {
    ...data,
    loading,
    /** 0-100 percentage */
    burnoutPct: Math.round(data.burnout_score * 100),
    stressPct:  Math.round(data.stress_level  * 100),
    /** High-risk if burnout > 70 % */
    isHighRisk: data.burnout_score >= 0.70,
    isCritical: data.burnout_score >= 0.85,
  };
}

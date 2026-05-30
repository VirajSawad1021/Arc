import { NextRequest } from 'next/server';
import { ok, err } from '@/lib/api';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import { isSupabaseConfigured } from '@/lib/supabaseUser';

/** GET /api/wellness?user_id=xxx — fetch latest wellness snapshot */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('user_id');
  if (!userId) return err('user_id required', 400);

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();

      // Try wellness_snapshots table first (written by backend WellnessAgent)
      const { data: snap } = await supabase
        .from('wellness_snapshots')
        .select('burnout_score,stress_level,advice,updated_at')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false })
        .limit(1)
        .single();

      if (snap) return ok(snap);

      // Fallback: read from profiles wellness columns if available
      const { data: profile } = await supabase
        .from('profiles')
        .select('wellness_score,burnout_risk')
        .eq('id', userId)
        .single();

      if (profile) {
        return ok({
          burnout_score: profile.burnout_risk ?? 0.3,
          stress_level:  1 - (profile.wellness_score ?? 0.7),
          advice: '',
          updated_at: new Date().toISOString(),
        });
      }
    } catch {
      // fall through to default
    }
  }

  // Default when no DB or no data yet
  return ok({
    burnout_score: 0.3,
    stress_level: 0.3,
    advice: '',
    updated_at: new Date().toISOString(),
  });
}

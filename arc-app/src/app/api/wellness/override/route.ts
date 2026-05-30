import { NextRequest } from 'next/server';
import { ok, err } from '@/lib/api';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import { isSupabaseConfigured, getAuthUserId } from '@/lib/supabaseUser';

/**
 * POST /api/wellness/override
 * Body: { date?: string, time?: string }
 *
 * Wellness Agent hard override — inserts a rest block into the planner
 * for the given date/time (defaults to today + next available slot).
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const today = new Date().toISOString().slice(0, 10);
  const date: string = body.date ?? today;
  const time: string = body.time ?? '15:00';

  const restBlock = {
    title: '🧘 Wellness Agent — Rest Block',
    date,
    time,
    duration: 30,
    subject: '#wellness',
    agent: 'wellness' as const,
    completed: false,
    is_rest_block: true,
    priority: 'urgent',
  };

  const userId = isSupabaseConfigured() ? await getAuthUserId() : null;
  if (!userId) {
    return ok({ task: { ...restBlock, id: `rest-${Date.now()}` }, source: 'mock' });
  }

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from('planner_tasks')
    .insert({ ...restBlock, user_id: userId })
    .select()
    .single();

  if (error) return err(error.message, 500);

  // Push a notification
  try {
    await supabase.from('notifications').insert({
      user_id: userId,
      title: '🧘 Wellness Override — Rest Block Added',
      body: `Wellness Agent inserted a 30-minute rest block at ${time} on ${date}.`,
      type: 'wellness',
      read: false,
    });
  } catch { /* notifications table optional */ }

  return ok({ task: data, source: 'supabase' });
}

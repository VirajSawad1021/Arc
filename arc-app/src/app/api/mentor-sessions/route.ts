import { NextRequest } from 'next/server';
import { ok, err } from '@/lib/api';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import { isSupabaseConfigured, getAuthUserId } from '@/lib/supabaseUser';
import { format, addDays } from 'date-fns';

const today = new Date();

/** Mock sessions for demo mode */
const MOCK_SESSIONS = [
  { id: 'm1', mentee_name: 'Kabir Mathur',   topic: 'ML project review',          session_date: format(addDays(today, 2), 'yyyy-MM-dd'),  session_time: '17:00', duration_min: 60, status: 'upcoming' },
  { id: 'm2', mentee_name: 'Sanya Bose',     topic: 'Full-stack architecture',     session_date: format(addDays(today, 4), 'yyyy-MM-dd'),  session_time: '15:30', duration_min: 45, status: 'upcoming' },
  { id: 'm3', mentee_name: 'Neha Rawat',     topic: 'PM interview simulation',     session_date: format(addDays(today, 5), 'yyyy-MM-dd'),  session_time: '18:00', duration_min: 90, status: 'upcoming' },
  { id: 'm4', mentee_name: 'Kabir Mathur',   topic: 'Kaggle competition strategy', session_date: format(addDays(today, -5), 'yyyy-MM-dd'), session_time: '16:00', duration_min: 60, status: 'completed' },
  { id: 'm5', mentee_name: 'Sanya Bose',     topic: 'Auth + deployment setup',     session_date: format(addDays(today, -7), 'yyyy-MM-dd'), session_time: '15:00', duration_min: 45, status: 'completed' },
  { id: 'm6', mentee_name: 'Tarun Khanna',   topic: 'Intro + goal setting',        session_date: format(addDays(today, -9), 'yyyy-MM-dd'), session_time: '14:00', duration_min: 30, status: 'completed' },
];

/** GET /api/mentor-sessions */
export async function GET() {
  const userId = isSupabaseConfigured() ? await getAuthUserId() : null;
  if (!userId) {
    return ok({ sessions: MOCK_SESSIONS, source: 'mock' });
  }

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from('mentor_sessions')
    .select('*, mentee:mentee_id(name)')
    .or(`mentor_id.eq.${userId},mentee_id.eq.${userId}`)
    .order('session_date', { ascending: true });

  if (error) {
    // Table may not exist yet — return mock
    return ok({ sessions: MOCK_SESSIONS, source: 'fallback' });
  }

  return ok({ sessions: data ?? [], source: 'supabase' });
}

/** POST /api/mentor-sessions — schedule a new session */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body?.mentee_name || !body?.session_date || !body?.session_time) {
    return err('Missing required fields: mentee_name, session_date, session_time');
  }

  const userId = isSupabaseConfigured() ? await getAuthUserId() : null;
  if (!userId) {
    return ok({
      session: {
        id: `mock-${Date.now()}`,
        ...body,
        status: 'upcoming',
        duration_min: body.duration_min ?? 60,
      },
      source: 'mock',
    });
  }

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from('mentor_sessions')
    .insert({
      mentor_id: userId,
      mentee_id: body.mentee_id ?? userId, // fallback for now
      topic: body.topic ?? '',
      session_date: body.session_date,
      session_time: body.session_time,
      duration_min: body.duration_min ?? 60,
      meet_link: body.meet_link ?? null,
      status: 'upcoming',
    })
    .select()
    .single();

  if (error) return err(error.message, 500);

  return ok({ session: data, source: 'supabase' }, 201);
}

/** PATCH /api/mentor-sessions — update session status / add notes */
export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body?.id) return err('Missing session id');

  const userId = isSupabaseConfigured() ? await getAuthUserId() : null;
  if (!userId) {
    return ok({ updated: true, source: 'mock' });
  }

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from('mentor_sessions')
    .update({
      status: body.status,
      notes: body.notes,
      rating: body.rating,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', body.id)
    .eq('mentor_id', userId)
    .select()
    .single();

  if (error) return err(error.message, 500);

  return ok({ session: data });
}

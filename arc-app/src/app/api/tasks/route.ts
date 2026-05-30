import { NextRequest } from 'next/server';
import { taskStore } from '@/lib/store';
import { ok, err } from '@/lib/api';
import { isSupabaseConfigured, getAuthUserId } from '@/lib/supabaseUser';
import { getResolvedUser } from '@/lib/supabaseAdmin';
import type { PlannerTask } from '@/types';

/** Map a planner_tasks DB row back to a PlannerTask frontend shape */
function dbRowToPlannerTask(row: Record<string, unknown>): PlannerTask {
  return {
    id:          String(row.id),
    date:        String(row.date ?? ''),
    time:        String(row.time ?? '09:00'),
    title:       String(row.title ?? ''),
    description: row.description ? String(row.description) : undefined,
    duration:    Number(row.duration ?? 30),
    agent:       (row.agent as PlannerTask['agent']) ?? 'manual',
    subject:     row.subject ? String(row.subject) : undefined,
    completed:   Boolean(row.completed),
    isRestBlock: Boolean(row.is_rest_block),
    priority:    (row.priority as PlannerTask['priority']) ?? 'important',
  };
}

/** GET /api/tasks — list all tasks (optionally filter by ?date=YYYY-MM-DD or ?completed=true|false) */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  const sessionUserId = isSupabaseConfigured() ? await getAuthUserId() : null;
  const { userId, supabase } = await getResolvedUser(sessionUserId);

  if (userId && supabase) {
    let query = supabase.from('planner_tasks').select('*').eq('user_id', userId);

    const date = searchParams.get('date');
    if (date) query = query.eq('date', date);

    const completed = searchParams.get('completed');
    if (completed === 'true')  query = query.eq('completed', true);
    if (completed === 'false') query = query.eq('completed', false);

    const { data, error } = await query.order('created_at', { ascending: true });
    if (error) {
      console.error('[tasks GET] Supabase error:', error.message);
    } else {
      const tasks = (data ?? []).map(r => dbRowToPlannerTask(r as Record<string, unknown>));
      // Sync to in-memory store so agents see real data
      tasks.forEach(t => {
        if (!taskStore.getById(t.id)) taskStore.create(t);
      });
      return ok(tasks);
    }
  }

  // ── In-memory fallback ──────────────────────────────────────────────────
  let tasks = taskStore.getAll();
  const date = searchParams.get('date');
  if (date) tasks = tasks.filter(t => t.date === date);
  const completed = searchParams.get('completed');
  if (completed === 'true')  tasks = tasks.filter(t => t.completed);
  if (completed === 'false') tasks = tasks.filter(t => !t.completed);
  return ok(tasks);
}

/** POST /api/tasks — create a new task */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || !body.title) return err('title is required');
  if (!body.date) return err('date is required');

  const sessionUserId = isSupabaseConfigured() ? await getAuthUserId() : null;
  const { userId, supabase } = await getResolvedUser(sessionUserId);

  if (userId && supabase) {
    const row = {
      user_id:      userId,
      date:         body.date,
      time:         (body.time ?? '09:00').slice(0, 5),
      title:        body.title,
      description:  body.description ?? null,
      duration:     body.duration ?? 30,
      agent:        body.agent ?? 'manual',
      subject:      body.subject ?? null,
      completed:    body.completed ?? false,
      is_rest_block:body.isRestBlock ?? false,
      priority:     body.priority ?? 'important',
    };
    const { data, error } = await supabase
      .from('planner_tasks')
      .insert([row])
      .select()
      .single();

    if (error) {
      console.error('[tasks POST] Supabase error:', error.message);
    } else {
      const task = dbRowToPlannerTask(data as Record<string, unknown>);
      taskStore.create(task); // mirror to in-memory
      return ok(task, 201);
    }
  }

  // ── In-memory fallback ──────────────────────────────────────────────────
  const task = taskStore.create({
    title:       body.title,
    date:        body.date,
    time:        body.time ?? '09:00',
    duration:    body.duration ?? 30,
    completed:   body.completed ?? false,
    agent:       body.agent ?? 'manual',
    priority:    body.priority ?? 'important',
    subject:     body.subject,
    description: body.description,
  });
  return ok(task, 201);
}

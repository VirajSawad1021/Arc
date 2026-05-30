import { NextRequest } from 'next/server';
import { taskStore } from '@/lib/store';
import { ok, err } from '@/lib/api';
import { isSupabaseConfigured, getAuthUserId } from '@/lib/supabaseUser';
import { getResolvedUser } from '@/lib/supabaseAdmin';
import type { PlannerTask } from '@/types';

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

/** GET /api/tasks/[id] */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const sessionUserId = isSupabaseConfigured() ? await getAuthUserId() : null;
  const { userId, supabase } = await getResolvedUser(sessionUserId);

  if (userId && supabase) {
    const { data, error } = await supabase
      .from('planner_tasks').select('*').eq('id', id).eq('user_id', userId).single();
    if (error) return err('Task not found', 404);
    return ok(dbRowToPlannerTask(data as Record<string, unknown>));
  }

  const task = taskStore.getById(id);
  if (!task) return err('Task not found', 404);
  return ok(task);
}

/** PATCH /api/tasks/[id] — update task (e.g. toggle complete) */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return err('Request body required');

  const sessionUserId = isSupabaseConfigured() ? await getAuthUserId() : null;
  const { userId, supabase } = await getResolvedUser(sessionUserId);

  if (userId && supabase) {
    const patch: Record<string, unknown> = {};
    if (body.title       !== undefined) patch.title        = body.title;
    if (body.completed   !== undefined) patch.completed    = body.completed;
    if (body.priority    !== undefined) patch.priority     = body.priority;
    if (body.description !== undefined) patch.description  = body.description;
    if (body.subject     !== undefined) patch.subject      = body.subject;
    if (body.time        !== undefined) patch.time         = body.time;
    if (body.duration    !== undefined) patch.duration     = body.duration;
    if (body.date        !== undefined) patch.date         = body.date;
    if (body.isRestBlock !== undefined) patch.is_rest_block = body.isRestBlock;

    const { data, error } = await supabase
      .from('planner_tasks').update(patch).eq('id', id).eq('user_id', userId).select().single();
    if (error) {
      // Fall through to in-memory
      console.error('[tasks PATCH] Supabase error:', error.message);
    } else {
      const task = dbRowToPlannerTask(data as Record<string, unknown>);
      taskStore.update(id, task); // mirror to in-memory
      return ok(task);
    }
  }

  const updated = taskStore.update(id, body);
  if (!updated) return err('Task not found', 404);
  return ok(updated);
}

/** DELETE /api/tasks/[id] */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const sessionUserId = isSupabaseConfigured() ? await getAuthUserId() : null;
  const { userId, supabase } = await getResolvedUser(sessionUserId);

  if (userId && supabase) {
    const { error } = await supabase
      .from('planner_tasks').delete().eq('id', id).eq('user_id', userId);
    if (error) {
      console.error('[tasks DELETE] Supabase error:', error.message);
    } else {
      taskStore.delete(id); // mirror to in-memory
      return ok({ deleted: true });
    }
  }

  const deleted = taskStore.delete(id);
  if (!deleted) return err('Task not found', 404);
  return ok({ deleted: true });
}

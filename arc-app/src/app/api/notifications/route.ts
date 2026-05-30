import { NextRequest } from 'next/server';
import { ok, err } from '@/lib/api';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import { isSupabaseConfigured, getAuthUserId } from '@/lib/supabaseUser';

export interface Notification {
  id: string;
  type: 'agent' | 'deadline' | 'opportunity' | 'social' | 'system';
  agentId?: string;
  title: string;
  body: string;
  href?: string;
  read: boolean;
  timestamp: string;
}

// In-memory notification store (fallback when Supabase is not configured)
let notifications: Notification[] = [];

/** Normalise Supabase DB row → frontend Notification shape */
function dbRowToNotification(row: Record<string, unknown>): Notification {
  return {
    id:        String(row.id),
    type:      (row.type as Notification['type']) ?? 'system',
    agentId:   row.agent_id ? String(row.agent_id) : undefined,
    title:     String(row.title ?? ''),
    body:      String(row.body ?? ''),
    href:      row.href ? String(row.href) : undefined,
    read:      Boolean(row.read),
    timestamp: row.created_at
      ? new Date(String(row.created_at)).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })
      : 'Just now',
  };
}

/**
 * GET /api/notifications — list notifications
 * Query: ?unread=true to show only unread
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const unreadOnly = searchParams.get('unread') === 'true';

  const userId = isSupabaseConfigured() ? await getAuthUserId() : null;
  if (isSupabaseConfigured() && userId) {
    const supabase = await createServerSupabaseClient();
    let query = supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (unreadOnly) query = query.eq('read', false);

    const { data, error } = await query;
    if (error) return err(error.message, 500);

    const rows = (data ?? []).map(dbRowToNotification);
    const unreadCount = rows.filter(n => !n.read).length;
    return ok({ notifications: rows, unreadCount });
  }

  // ── In-memory fallback ──────────────────────────────────────────────────
  const filtered = unreadOnly ? notifications.filter(n => !n.read) : notifications;
  return ok({ notifications: filtered, unreadCount: notifications.filter(n => !n.read).length });
}

/**
 * PATCH /api/notifications — mark as read
 * Body: { id?: string } — omit id to mark all as read
 */
export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}));

  const userId = isSupabaseConfigured() ? await getAuthUserId() : null;
  if (isSupabaseConfigured() && userId) {
    const supabase = await createServerSupabaseClient();
    let query = supabase
      .from('notifications')
      .update({ read: true })
      .eq('user_id', userId);

    if (body.id) query = query.eq('id', body.id);

    const { error } = await query;
    if (error) return err(error.message, 500);

    // Return updated unread count
    const { data } = await supabase
      .from('notifications')
      .select('id')
      .eq('user_id', userId)
      .eq('read', false);

    return ok({ unreadCount: (data ?? []).length });
  }

  // ── In-memory fallback ──────────────────────────────────────────────────
  if (body.id) {
    notifications = notifications.map(n => n.id === body.id ? { ...n, read: true } : n);
  } else {
    notifications = notifications.map(n => ({ ...n, read: true }));
  }
  return ok({ unreadCount: notifications.filter(n => !n.read).length });
}

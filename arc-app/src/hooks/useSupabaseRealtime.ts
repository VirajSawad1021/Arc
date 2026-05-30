/**
 * useSupabaseRealtime
 *
 * Generic hook that subscribes to a Supabase Realtime channel and calls
 * `onEvent` whenever a postgres_changes event or broadcast message fires.
 *
 * Replaces WebSockets + Redis with Supabase Realtime.
 *
 * Usage:
 *   useSupabaseRealtime({
 *     channel: 'notifications',
 *     table: 'notifications',
 *     filter: `user_id=eq.${userId}`,
 *     onEvent: (payload) => setNotifications(prev => [payload.new, ...prev]),
 *   });
 *
 * Docs: https://supabase.com/docs/guides/realtime
 */
'use client';

import { useEffect, useRef } from 'react';
import { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { getSupabaseClient } from '@/lib/supabase';

export type RealtimeEvent = 'INSERT' | 'UPDATE' | 'DELETE' | '*';

interface UseSupabaseRealtimeOptions<T extends Record<string, unknown>> {
  /** Channel name — must be unique per subscription. */
  channel: string;
  /** Postgres table to watch. Leave undefined to use broadcast-only mode. */
  table?: string;
  /** Optional row filter, e.g. `user_id=eq.abc123` */
  filter?: string;
  /** Which DML events to listen for. Defaults to all. */
  event?: RealtimeEvent;
  /** Called every time a matching event fires. */
  onEvent: (payload: RealtimePostgresChangesPayload<T>) => void;
  /** Set to false to pause the subscription without unmounting. */
  enabled?: boolean;
}

export function useSupabaseRealtime<T extends Record<string, unknown>>({
  channel,
  table,
  filter,
  event = '*',
  onEvent,
  enabled = true,
}: UseSupabaseRealtimeOptions<T>) {
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const supabase = getSupabaseClient();
    const ch = supabase.channel(channel);

    if (table) {
      ch.on(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        'postgres_changes' as any,
        {
          event,
          schema: 'public',
          table,
          ...(filter ? { filter } : {}),
        },
        onEvent,
      );
    }

    ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        console.debug(`[Realtime] subscribed to channel: ${channel}`);
      }
    });

    channelRef.current = ch;

    return () => {
      supabase.removeChannel(ch);
    };
  }, [channel, table, filter, event, enabled]); // onEvent intentionally omitted — use stable refs if needed
}

// ---------------------------------------------------------------------------
// Convenience: broadcast helpers (agent → UI push messages)
// ---------------------------------------------------------------------------

/**
 * useAgentBroadcast — subscribes to a broadcast channel where agent
 * microservices push live status updates to the front-end without a full DB write.
 *
 * Usage:
 *   useAgentBroadcast('agent:flow', (msg) => console.log(msg));
 */
export function useAgentBroadcast(
  agentId: string,
  onMessage: (msg: { agentId: string; type: string; payload: unknown }) => void,
  enabled = true,
) {
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const supabase = getSupabaseClient();
    const channel = `agent:${agentId}`;
    const ch = supabase.channel(channel);

    ch.on('broadcast', { event: 'agent_update' }, ({ payload }) => {
      onMessage(payload as { agentId: string; type: string; payload: unknown });
    });

    ch.subscribe();
    channelRef.current = ch;

    return () => {
      supabase.removeChannel(ch);
    };
  }, [agentId, enabled]);
}

// ---------------------------------------------------------------------------
// Agent activity log stream (broadcast channel: 'agent-logs')
// ---------------------------------------------------------------------------

export interface AgentLogEvent {
  id: string;
  agent: string;
  action: string;
  timestamp: string;
}

/**
 * useAgentLogs — subscribe to global agent activity log broadcasts.
 * Agents push `{ id, agent, action, timestamp }` events to 'agent-logs' channel.
 */
export function useAgentLogs(
  onLog: (log: AgentLogEvent) => void,
  enabled = true,
) {
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const supabase = getSupabaseClient();
    const ch = supabase.channel('agent-logs');

    ch.on('broadcast', { event: 'agent_log' }, ({ payload }) => {
      const log = payload as AgentLogEvent;
      if (log?.id && log?.agent && log?.action) {
        onLog(log);
      }
    });

    ch.subscribe();
    channelRef.current = ch;

    return () => {
      supabase.removeChannel(ch);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
}

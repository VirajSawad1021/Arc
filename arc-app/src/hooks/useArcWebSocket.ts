/**
 * useArcWebSocket — connects the frontend to the FastAPI backend WebSocket.
 *
 * Endpoint: ws://<NEXT_PUBLIC_BACKEND_URL>/ws/{userId}
 *
 * Features:
 *  - Auto-connects when userId is available
 *  - Exponential back-off reconnect (max 30 s)
 *  - Ping/pong keepalive every 20 s
 *  - Dispatches received events to registered listeners by `type`
 *  - Exposes `send(payload)` for client → server messages
 *  - `status`: 'connecting' | 'connected' | 'disconnected'
 *
 * Usage:
 *   const { status, on, off } = useArcWebSocket(userId);
 *   useEffect(() => {
 *     on('notification', (data) => console.log('new notif', data));
 *     return () => off('notification');
 *   }, [on, off]);
 */
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type WSStatus = 'connecting' | 'connected' | 'disconnected';
export type WSListener = (data: Record<string, unknown>) => void;

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:8000';
const WS_BASE = BACKEND_URL.replace(/^http/, 'ws');

const PING_INTERVAL_MS = 20_000;
const MAX_RETRY_MS     = 30_000;

export function useArcWebSocket(userId: string | null | undefined) {
  const [status, setStatus] = useState<WSStatus>('disconnected');
  const wsRef       = useRef<WebSocket | null>(null);
  const retryMs     = useRef(1000);
  const retryTimer  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pingTimer   = useRef<ReturnType<typeof setInterval> | null>(null);
  const listeners   = useRef<Map<string, WSListener[]>>(new Map());
  const mounted     = useRef(true);

  // Register an event listener
  const on = useCallback((type: string, fn: WSListener) => {
    const list = listeners.current.get(type) ?? [];
    listeners.current.set(type, [...list, fn]);
  }, []);

  // Remove an event listener
  const off = useCallback((type: string, fn?: WSListener) => {
    if (!fn) {
      listeners.current.delete(type);
    } else {
      const list = listeners.current.get(type) ?? [];
      listeners.current.set(type, list.filter(l => l !== fn));
    }
  }, []);

  // Send a message to the backend
  const send = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  // Dispatch a received message to all matching listeners
  const dispatch = useCallback((raw: string) => {
    try {
      const msg = JSON.parse(raw) as Record<string, unknown>;
      const type = (msg.type as string) ?? '__unknown__';
      const all = [
        ...(listeners.current.get(type) ?? []),
        ...(listeners.current.get('*') ?? []),
      ];
      all.forEach(fn => fn(msg));
    } catch {
      // ignore malformed frames
    }
  }, []);

  const connect = useCallback(() => {
    if (!userId || !mounted.current) return;

    setStatus('connecting');
    const url = `${WS_BASE}/ws/${userId}`;
    const ws  = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      if (!mounted.current) { ws.close(); return; }
      setStatus('connected');
      retryMs.current = 1000;

      // Start keepalive ping
      pingTimer.current = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.send('ping');
      }, PING_INTERVAL_MS);
    };

    ws.onmessage = (evt) => {
      if (evt.data === 'pong') return;  // keepalive reply
      dispatch(evt.data as string);
    };

    ws.onerror = () => { /* handled by onclose */ };

    ws.onclose = () => {
      if (!mounted.current) return;
      setStatus('disconnected');
      if (pingTimer.current) clearInterval(pingTimer.current);

      // Exponential back-off reconnect
      retryTimer.current = setTimeout(() => {
        if (mounted.current) {
          retryMs.current = Math.min(retryMs.current * 2, MAX_RETRY_MS);
          connect();
        }
      }, retryMs.current);
    };
  }, [userId, dispatch]);

  useEffect(() => {
    mounted.current = true;
    connect();
    return () => {
      mounted.current = false;
      if (pingTimer.current)  clearInterval(pingTimer.current);
      if (retryTimer.current) clearTimeout(retryTimer.current);
      wsRef.current?.close();
    };
  }, [connect]);

  return { status, on, off, send };
}

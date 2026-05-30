/**
 * useBackgroundAgents — periodically triggers background agent runs.
 *
 * Every POLL_INTERVAL_MS the hook calls POST /agents/background-run on the
 * FastAPI backend with a set of default triggers. This drives the autonomous
 * background behaviour of ARC agents (wellness check, study check, etc.).
 *
 * Also exposes:
 *   triggerNow(triggers?)  — fire immediately, useful for manual "run all"
 *   lastRun                — ISO timestamp of the last successful trigger
 *   isRunning              — true while a request is in-flight
 */
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useUser } from '@/hooks/useUser';

const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:8000';
const POLL_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

const DEFAULT_TRIGGERS = [
  'wellness_check',
  'study_check',
  'opportunity_scan',
  'goal_review',
];

export function useBackgroundAgents() {
  const { id: userId } = useUser() as { id?: string };
  const [lastRun, setLastRun]     = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const triggerNow = useCallback(
    async (triggers: string[] = DEFAULT_TRIGGERS) => {
      if (!userId) return;
      setIsRunning(true);
      try {
        await fetch(`${BACKEND}/agents/background-run`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user_id: userId, triggers }),
        });
        setLastRun(new Date().toISOString());
      } catch {
        // silently fail — background agents are best-effort
      } finally {
        setIsRunning(false);
      }
    },
    [userId],
  );

  // Initial trigger on mount (after a short delay to let the page load)
  useEffect(() => {
    if (!userId) return;
    const initial = setTimeout(() => triggerNow(), 3000);
    return () => clearTimeout(initial);
  }, [userId, triggerNow]);

  // Periodic polling
  useEffect(() => {
    if (!userId) return;
    timerRef.current = setInterval(() => triggerNow(), POLL_INTERVAL_MS);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [userId, triggerNow]);

  return { triggerNow, lastRun, isRunning };
}

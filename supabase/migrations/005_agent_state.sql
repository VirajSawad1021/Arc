-- ============================================================
-- Migration 005: agent_state — Supabase KV store for Python backend
-- Replaces Redis for ephemeral agent state, cached schedules,
-- study plans, and cross-agent signals.
--
-- Run in: Supabase Dashboard → SQL Editor
-- ============================================================

-- ── Table ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.agent_state (
  key         TEXT        PRIMARY KEY,
  value       JSONB       NOT NULL DEFAULT '{}',
  expires_at  TIMESTAMPTZ,                          -- NULL = never expires
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Row Level Security ────────────────────────────────────────────────────
ALTER TABLE public.agent_state ENABLE ROW LEVEL SECURITY;

-- Only the Python backend (service role) should read/write this table.
-- Browser clients never touch it directly.
CREATE POLICY "Service role manages agent state"
  ON public.agent_state
  FOR ALL
  USING  (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ── Updated-at trigger ────────────────────────────────────────────────────
-- Reuse the set_updated_at() function already defined in earlier migrations.
CREATE TRIGGER set_agent_state_updated_at
  BEFORE UPDATE ON public.agent_state
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ── Optional: auto-purge expired rows (run as a scheduled job) ───────────
-- CREATE INDEX IF NOT EXISTS idx_agent_state_expires ON public.agent_state (expires_at)
--   WHERE expires_at IS NOT NULL;
--
-- Cleanup function (call from a pg_cron job or Supabase Edge Function):
-- DELETE FROM public.agent_state WHERE expires_at IS NOT NULL AND expires_at < NOW();

-- ── Wellness snapshots UNIQUE constraint (idempotent) ────────────────────
-- Ensures wellness_agent upsert on_conflict="user_id" works.
-- Safe to re-run — constraint already exists in RESET_AND_FRESH_SCHEMA.sql.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'uq_wellness_snapshot'
  ) THEN
    ALTER TABLE public.wellness_snapshots
      ADD CONSTRAINT uq_wellness_snapshot UNIQUE (user_id);
  END IF;
END $$;

-- ============================================================
-- Migration 004: planner_tasks table
-- Maps 1-to-1 with the frontend PlannerTask type.
-- Run this in: Supabase Dashboard → SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS public.planner_tasks (
  id            TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id       UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  date          DATE        NOT NULL,
  time          TEXT        NOT NULL DEFAULT '09:00',
  title         TEXT        NOT NULL,
  description   TEXT,
  duration      INT         NOT NULL DEFAULT 30,
  agent         TEXT        NOT NULL DEFAULT 'manual',
  subject       TEXT,
  completed     BOOLEAN     NOT NULL DEFAULT FALSE,
  is_rest_block BOOLEAN     NOT NULL DEFAULT FALSE,
  priority      TEXT        DEFAULT 'important'
    CHECK (priority IN ('urgent-important', 'important', 'urgent', 'neither')),
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.planner_tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can CRUD own planner tasks"
  ON public.planner_tasks FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_planner_tasks_user_date
  ON public.planner_tasks (user_id, date);

CREATE TRIGGER set_planner_tasks_updated_at
  BEFORE UPDATE ON public.planner_tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Realtime
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.planner_tasks;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;

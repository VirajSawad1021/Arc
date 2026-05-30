-- ============================================================
-- 007 — POST COMMENTS + DATA RESET
-- Run this on your Supabase project via the SQL Editor.
-- ============================================================

-- ── 1. TRUNCATE ALL DATA (keep profiles / auth) ──────────────
TRUNCATE TABLE public.planner_tasks        RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.chat_messages        RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.notifications        RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.flashcard_decks      RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.flashcards           RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.study_sessions       RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.opportunities        RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.campus_posts         RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.emails               RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.wellness_snapshots   RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.agent_state          RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.orbit_signals        RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.goals                RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.goal_milestones      RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.skills               RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.achievements         RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.research_papers      RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.scheduled_study_blocks RESTART IDENTITY CASCADE;

-- ── 2. WIDEN campus_posts TYPE CHECK ─────────────────────────
-- Allow the richer post types used in the UI
ALTER TABLE public.campus_posts
  DROP CONSTRAINT IF EXISTS campus_posts_type_check;

ALTER TABLE public.campus_posts
  ADD CONSTRAINT campus_posts_type_check
  CHECK (type IN (
    'looking_for_team', 'collab', 'event', 'lost_found', 'general',
    'project', 'research', 'announcement', 'advice', 'opportunity'
  ));

-- Also allow agent-sourced posts without requiring auth.uid()
-- (service role bypasses RLS but this makes it explicit)
DROP POLICY IF EXISTS "Service role insert campus posts" ON public.campus_posts;
CREATE POLICY "Service role insert campus posts"
  ON public.campus_posts FOR INSERT
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Service role update campus posts" ON public.campus_posts;
CREATE POLICY "Service role update campus posts"
  ON public.campus_posts FOR UPDATE
  USING (auth.role() = 'service_role');

-- ── 3. POST COMMENTS TABLE ────────────────────────────────────
DROP TABLE IF EXISTS public.post_comments CASCADE;

CREATE TABLE public.post_comments (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id     UUID        NOT NULL REFERENCES public.campus_posts(id) ON DELETE CASCADE,
  -- NULL user_id means it was written by an agent
  user_id     UUID        REFERENCES public.profiles(id) ON DELETE SET NULL,
  agent_id    TEXT,        -- e.g. 'study', 'opportunity', 'research'
  agent_name  TEXT,        -- e.g. 'Study Agent'
  content     TEXT        NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_post_comments_post ON public.post_comments (post_id, created_at);

ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;

-- Anyone can read comments
CREATE POLICY "Anyone reads post comments"
  ON public.post_comments FOR SELECT
  USING (TRUE);

-- Authenticated users can add their own comments
CREATE POLICY "Users insert own comments"
  ON public.post_comments FOR INSERT
  WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

-- Users can delete their own comments
CREATE POLICY "Users delete own comments"
  ON public.post_comments FOR DELETE
  USING (auth.uid() = user_id);

-- Service role (agents) can do everything
CREATE POLICY "Service role all on post_comments"
  ON public.post_comments FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ── 4. ADD post_comments TO REALTIME ─────────────────────────
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.post_comments;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Also make sure campus_posts is in realtime (may already be)
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.campus_posts;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── 5. CAMPUS POSTS: allow null user_id for agent posts ──────
ALTER TABLE public.campus_posts
  ALTER COLUMN user_id DROP NOT NULL;

-- Add author_name + author_role columns for agent-authored posts
ALTER TABLE public.campus_posts
  ADD COLUMN IF NOT EXISTS author_name TEXT,
  ADD COLUMN IF NOT EXISTS author_role TEXT DEFAULT 'student',
  ADD COLUMN IF NOT EXISTS agent_posted BOOLEAN DEFAULT FALSE;

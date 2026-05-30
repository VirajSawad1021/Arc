-- ============================================================
-- ARC — Supabase Initial Schema
-- Run in: Supabase Dashboard → SQL Editor
-- Or: supabase db push  (with Supabase CLI)
-- ============================================================

-- Enable pgvector for semantic search
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================================
-- 1. PROFILES
-- One row per user, created automatically on sign-up via trigger
-- ============================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT,
  email       TEXT UNIQUE,
  role        TEXT DEFAULT 'student',          -- student | faculty | admin
  avatar_url  TEXT,
  bio         TEXT,
  university  TEXT,
  major       TEXT,
  year        INT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-create profile row on new user sign-up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, role)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'name',
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'student')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- 2. TASKS (Eisenhower matrix tasks)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.tasks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  description TEXT,
  quadrant    TEXT NOT NULL CHECK (quadrant IN ('do', 'schedule', 'delegate', 'eliminate')),
  completed   BOOLEAN DEFAULT FALSE,
  due_date    DATE,
  priority    TEXT DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  tags        TEXT[] DEFAULT '{}',
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 3. NOTIFICATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS public.notifications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type        TEXT NOT NULL CHECK (type IN ('agent', 'deadline', 'opportunity', 'social', 'system')),
  agent_id    TEXT,
  title       TEXT NOT NULL,
  body        TEXT,
  href        TEXT,
  read        BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 4. CHAT MESSAGES (agent conversations)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  agent_id    TEXT NOT NULL,
  role        TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content     TEXT NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 5. OPPORTUNITIES (pgvector semantic search)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.opportunities (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title         TEXT NOT NULL,
  organization  TEXT,
  description   TEXT,
  deadline      DATE,
  url           TEXT,
  tags          TEXT[] DEFAULT '{}',
  type          TEXT DEFAULT 'internship',  -- internship | scholarship | hackathon | research | grant
  location      TEXT,
  -- pgvector embedding for semantic match (text-embedding-3-small → 1536 dims)
  embedding     VECTOR(1536),
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast cosine similarity search
CREATE INDEX IF NOT EXISTS opportunities_embedding_idx
  ON public.opportunities
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

-- RPC: match_opportunities — called by the opportunity agent
CREATE OR REPLACE FUNCTION public.match_opportunities(
  query_embedding VECTOR(1536),
  match_threshold FLOAT DEFAULT 0.7,
  match_count     INT   DEFAULT 10
)
RETURNS TABLE (
  id           UUID,
  title        TEXT,
  organization TEXT,
  description  TEXT,
  deadline     DATE,
  url          TEXT,
  tags         TEXT[],
  type         TEXT,
  similarity   FLOAT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    o.id,
    o.title,
    o.organization,
    o.description,
    o.deadline,
    o.url,
    o.tags,
    o.type,
    1 - (o.embedding <=> query_embedding) AS similarity
  FROM public.opportunities o
  WHERE 1 - (o.embedding <=> query_embedding) > match_threshold
  ORDER BY o.embedding <=> query_embedding
  LIMIT match_count;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- 6. CAMPUS POSTS (CampusOrbit)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.campus_posts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type        TEXT NOT NULL CHECK (type IN ('looking_for_team', 'collab', 'event', 'lost_found', 'general')),
  content     TEXT NOT NULL,
  tags        TEXT[] DEFAULT '{}',
  likes       INT DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 7. STUDY SESSIONS (Pomodoro / Study tracker)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.study_sessions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject      TEXT,
  duration_min INT,
  session_type TEXT DEFAULT 'pomodoro' CHECK (session_type IN ('pomodoro', 'flow', 'review')),
  completed    BOOLEAN DEFAULT FALSE,
  started_at   TIMESTAMPTZ DEFAULT NOW(),
  ended_at     TIMESTAMPTZ
);

-- ============================================================
-- 8. DAILY PLAN ENTRIES
-- ============================================================
CREATE TABLE IF NOT EXISTS public.daily_plan_entries (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  date        DATE NOT NULL DEFAULT CURRENT_DATE,
  time_slot   TEXT,                          -- e.g. "09:00"
  title       TEXT NOT NULL,
  type        TEXT DEFAULT 'task',           -- task | study | break | meeting
  duration    INT DEFAULT 30,               -- minutes
  completed   BOOLEAN DEFAULT FALSE,
  order_index INT DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ROW-LEVEL SECURITY
-- ============================================================

-- Enable RLS on all user tables
ALTER TABLE public.profiles          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campus_posts      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_plan_entries ENABLE ROW LEVEL SECURITY;
-- opportunities are public read, admin write
ALTER TABLE public.opportunities     ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "Users can read own profile"   ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- TASKS
CREATE POLICY "Users can CRUD own tasks" ON public.tasks
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- NOTIFICATIONS
CREATE POLICY "Users can read own notifications" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update own notifications" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Service role can insert notifications" ON public.notifications
  FOR INSERT WITH CHECK (TRUE);  -- restrict further if needed

-- CHAT MESSAGES
CREATE POLICY "Users can CRUD own chat messages" ON public.chat_messages
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- CAMPUS POSTS (public read, own write)
CREATE POLICY "Anyone can read campus posts" ON public.campus_posts FOR SELECT USING (TRUE);
CREATE POLICY "Users can insert own posts"   ON public.campus_posts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own posts"   ON public.campus_posts FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own posts"   ON public.campus_posts FOR DELETE USING (auth.uid() = user_id);

-- STUDY SESSIONS
CREATE POLICY "Users can CRUD own study sessions" ON public.study_sessions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- DAILY PLAN ENTRIES
CREATE POLICY "Users can CRUD own plan entries" ON public.daily_plan_entries
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- OPPORTUNITIES (public read)
CREATE POLICY "Anyone can read opportunities" ON public.opportunities FOR SELECT USING (TRUE);

-- ============================================================
-- REALTIME PUBLICATIONS
-- Enable Realtime for tables that the frontend subscribes to
-- ALTER PUBLICATION does NOT support IF EXISTS — use a DO block instead
-- ============================================================
DO $$
BEGIN
  -- Drop tables from publication only if they are already members (idempotent)
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.notifications;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'tasks'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.tasks;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.chat_messages;
  END IF;
END$$;

-- Add tables fresh (also wrapped in DO to handle edge cases)
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tasks;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END$$;

-- ============================================================
-- UPDATED_AT TRIGGER (auto-update updated_at column)
-- ============================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

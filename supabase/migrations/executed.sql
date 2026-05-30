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






-- ============================================================
-- ARC — Supplementary Schema (run AFTER 001_initial_schema.sql)
-- Covers: Auth helpers, Flashcards, Emails, Flashcard Decks,
--         Clubs, Goals, Skills, Research Bookmarks,
--         Scheduled Study Blocks, Onboarding, Agent Preferences,
--         Analytics snapshots, Seed data
-- ============================================================


-- ============================================================
-- AUTH: Email confirmation & password reset are handled
-- automatically by Supabase Auth. No extra tables needed.
-- Enable the providers you want in the Supabase Dashboard:
--   Authentication → Providers → Email (already on by default)
--   Turn ON "Confirm email" and "Secure email change" as needed.
-- ============================================================


-- ============================================================
-- 9. FLASHCARD DECKS + CARDS
-- ============================================================
CREATE TABLE IF NOT EXISTS public.flashcard_decks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  subject     TEXT,
  color       TEXT DEFAULT '#5B4EFF',
  card_count  INT DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.flashcards (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deck_id     UUID NOT NULL REFERENCES public.flashcard_decks(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  front       TEXT NOT NULL,
  back        TEXT NOT NULL,
  -- Spaced repetition fields
  ease_factor FLOAT DEFAULT 2.5,
  interval    INT DEFAULT 1,       -- days until next review
  repetitions INT DEFAULT 0,
  next_review DATE DEFAULT CURRENT_DATE,
  last_rating INT,                 -- 1=Again 2=Hard 3=Good 4=Easy
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-update card_count on flashcard_decks
CREATE OR REPLACE FUNCTION public.sync_deck_card_count()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.flashcard_decks
  SET card_count = (
    SELECT COUNT(*) FROM public.flashcards WHERE deck_id = COALESCE(NEW.deck_id, OLD.deck_id)
  )
  WHERE id = COALESCE(NEW.deck_id, OLD.deck_id);
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS sync_deck_count_insert ON public.flashcards;
CREATE TRIGGER sync_deck_count_insert
  AFTER INSERT OR DELETE ON public.flashcards
  FOR EACH ROW EXECUTE FUNCTION public.sync_deck_card_count();


-- ============================================================
-- 10. EMAILS (Teacher send-mail / inbox)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.emails (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,   -- inbox owner
  from_name    TEXT NOT NULL,
  from_email   TEXT NOT NULL,
  to_email     TEXT,
  subject      TEXT NOT NULL,
  body         TEXT,
  snippet      TEXT,          -- short preview
  category     TEXT DEFAULT 'read' CHECK (category IN ('action', 'read', 'delegate', 'archive')),
  is_sent      BOOLEAN DEFAULT FALSE,
  read         BOOLEAN DEFAULT FALSE,
  priority     TEXT DEFAULT 'normal' CHECK (priority IN ('high', 'normal', 'low')),
  tags         TEXT[] DEFAULT '{}',
  received_at  TIMESTAMPTZ DEFAULT NOW(),
  created_at   TIMESTAMPTZ DEFAULT NOW()
);


-- ============================================================
-- 11. CLUBS
-- ============================================================
CREATE TABLE IF NOT EXISTS public.clubs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL UNIQUE,
  description   TEXT,
  category      TEXT,   -- Tech | Cultural | Sports | etc.
  logo_url      TEXT,
  cover_url     TEXT,
  member_count  INT DEFAULT 0,
  is_open       BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.club_members (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id    UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role       TEXT DEFAULT 'Member' CHECK (role IN ('President', 'Vice President', 'Secretary', 'Treasurer', 'Core Member', 'Member')),
  joined_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (club_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.club_events (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id      UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  created_by   UUID NOT NULL REFERENCES public.profiles(id),
  title        TEXT NOT NULL,
  description  TEXT,
  location     TEXT,
  event_type   TEXT DEFAULT 'meetup' CHECK (event_type IN ('meetup', 'workshop', 'competition', 'social', 'hackathon', 'other')),
  starts_at    TIMESTAMPTZ NOT NULL,
  ends_at      TIMESTAMPTZ,
  capacity     INT,
  rsvp_count   INT DEFAULT 0,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.club_announcements (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id     UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  author_id   UUID NOT NULL REFERENCES public.profiles(id),
  title       TEXT NOT NULL,
  body        TEXT,
  target      TEXT DEFAULT 'both' CHECK (target IN ('campus', 'open', 'both')),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.club_applications (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id      UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  applicant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status       TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  message      TEXT,
  applied_at   TIMESTAMPTZ DEFAULT NOW(),
  resolved_at  TIMESTAMPTZ,
  UNIQUE (club_id, applicant_id)
);

-- Keep member_count current
CREATE OR REPLACE FUNCTION public.sync_club_member_count()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.clubs
  SET member_count = (
    SELECT COUNT(*) FROM public.club_members WHERE club_id = COALESCE(NEW.club_id, OLD.club_id)
  )
  WHERE id = COALESCE(NEW.club_id, OLD.club_id);
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS sync_club_members_count ON public.club_members;
CREATE TRIGGER sync_club_members_count
  AFTER INSERT OR DELETE ON public.club_members
  FOR EACH ROW EXECUTE FUNCTION public.sync_club_member_count();


-- ============================================================
-- 12. GOALS
-- ============================================================
CREATE TABLE IF NOT EXISTS public.goals (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title        TEXT NOT NULL,
  description  TEXT,
  category     TEXT DEFAULT 'academic' CHECK (category IN ('academic', 'career', 'skill', 'wellness', 'social', 'other')),
  status       TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused', 'abandoned')),
  progress     INT DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  target_date  DATE,
  color        TEXT DEFAULT '#5B4EFF',
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.goal_milestones (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id    UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  completed  BOOLEAN DEFAULT FALSE,
  due_date   DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);


-- ============================================================
-- 13. SKILLS
-- ============================================================
CREATE TABLE IF NOT EXISTS public.skills (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  category     TEXT DEFAULT 'technical' CHECK (category IN ('technical', 'soft', 'language', 'tool', 'domain')),
  level        INT DEFAULT 50 CHECK (level BETWEEN 0 AND 100),  -- 0-100 proficiency
  verified     BOOLEAN DEFAULT FALSE,   -- e.g. via a project/cert
  source       TEXT,                    -- 'self' | 'agent' | 'project'
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, name)
);


-- ============================================================
-- 14. ACHIEVEMENTS / BADGES
-- ============================================================
CREATE TABLE IF NOT EXISTS public.achievements (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title        TEXT NOT NULL,
  description  TEXT,
  badge_emoji  TEXT DEFAULT '🏆',
  category     TEXT DEFAULT 'academic',
  earned_at    TIMESTAMPTZ DEFAULT NOW(),
  metadata     JSONB DEFAULT '{}'
);


-- ============================================================
-- 15. RESEARCH BOOKMARKS / PAPERS
-- ============================================================
CREATE TABLE IF NOT EXISTS public.research_papers (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title         TEXT NOT NULL,
  authors       TEXT[],
  abstract      TEXT,
  venue         TEXT,    -- conference / journal name
  year          INT,
  url           TEXT,
  doi           TEXT,
  tags          TEXT[] DEFAULT '{}',
  notes         TEXT,
  status        TEXT DEFAULT 'saved' CHECK (status IN ('saved', 'reading', 'read', 'cited')),
  embedding     VECTOR(1536),   -- for semantic search across saved papers
  saved_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS research_papers_embedding_idx
  ON public.research_papers
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 50);


-- ============================================================
-- 16. SCHEDULED STUDY BLOCKS (Exam Prep per-topic scheduling)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.scheduled_study_blocks (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject       TEXT NOT NULL,
  topic         TEXT,
  block_type    TEXT DEFAULT 'Review' CHECK (block_type IN ('Review', 'Practice', 'Mock Exam', 'Flashcards')),
  duration_min  INT DEFAULT 50,
  scheduled_at  TIMESTAMPTZ,
  completed     BOOLEAN DEFAULT FALSE,
  notes         TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);


-- ============================================================
-- 17. ONBOARDING / COGNITIVE FINGERPRINT
-- ============================================================
CREATE TABLE IF NOT EXISTS public.onboarding_responses (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
  -- Step 1: role already captured in profiles.role
  -- Step 2: goals
  selected_goals    TEXT[] DEFAULT '{}',
  -- Step 3: cognitive dimensions (sliders 0-100)
  focus_level       INT DEFAULT 50,
  memory_strength   INT DEFAULT 50,
  creativity        INT DEFAULT 50,
  analytical        INT DEFAULT 50,
  -- Step 4: agents enabled
  enabled_agents    TEXT[] DEFAULT '{}',
  -- Step 5: schedule preferences
  wake_time         TEXT,    -- e.g. "07:00"
  sleep_time        TEXT,    -- e.g. "23:00"
  peak_hours        TEXT,    -- e.g. "morning" | "afternoon" | "evening"
  completed         BOOLEAN DEFAULT FALSE,
  completed_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);


-- ============================================================
-- 18. AGENT PREFERENCES (per-user agent config)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.agent_preferences (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  agent_id    TEXT NOT NULL,   -- matches the string IDs used in frontend (flow, study, research, etc.)
  active      BOOLEAN DEFAULT TRUE,
  config      JSONB DEFAULT '{}',   -- agent-specific settings (frequency, tone, etc.)
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, agent_id)
);


-- ============================================================
-- 19. ANALYTICS SNAPSHOTS (daily aggregated metrics)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.analytics_snapshots (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  snapshot_date       DATE NOT NULL DEFAULT CURRENT_DATE,
  study_hours         FLOAT DEFAULT 0,
  tasks_completed     INT DEFAULT 0,
  focus_score         INT DEFAULT 0,       -- 0-100
  wellness_score      INT DEFAULT 0,       -- 0-100
  sessions_count      INT DEFAULT 0,
  chat_messages_count INT DEFAULT 0,
  metadata            JSONB DEFAULT '{}',
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, snapshot_date)
);


-- ============================================================
-- ROW-LEVEL SECURITY — new tables
-- ============================================================

ALTER TABLE public.flashcard_decks         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcards              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emails                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clubs                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_members            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_events             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_announcements      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_applications       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_milestones         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_papers         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheduled_study_blocks  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.onboarding_responses    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_preferences       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_snapshots     ENABLE ROW LEVEL SECURITY;

-- FLASHCARD DECKS
CREATE POLICY "Users can CRUD own decks" ON public.flashcard_decks
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- FLASHCARDS
CREATE POLICY "Users can CRUD own cards" ON public.flashcards
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- EMAILS
CREATE POLICY "Users can CRUD own emails" ON public.emails
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- CLUBS (public read, admin write)
CREATE POLICY "Anyone can read clubs"    ON public.clubs FOR SELECT USING (TRUE);
CREATE POLICY "Service role manages clubs" ON public.clubs FOR ALL USING (auth.role() = 'service_role');

-- CLUB MEMBERS
CREATE POLICY "Anyone can read club members" ON public.club_members FOR SELECT USING (TRUE);
CREATE POLICY "Users can join/leave clubs"   ON public.club_members
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- CLUB EVENTS
CREATE POLICY "Anyone can read events" ON public.club_events FOR SELECT USING (TRUE);
CREATE POLICY "Club members can create events" ON public.club_events
  FOR INSERT WITH CHECK (
    auth.uid() = created_by AND EXISTS (
      SELECT 1 FROM public.club_members
      WHERE club_id = club_events.club_id AND user_id = auth.uid()
    )
  );

-- CLUB ANNOUNCEMENTS
CREATE POLICY "Anyone can read announcements" ON public.club_announcements FOR SELECT USING (TRUE);
CREATE POLICY "Club members can post announcements" ON public.club_announcements
  FOR INSERT WITH CHECK (
    auth.uid() = author_id AND EXISTS (
      SELECT 1 FROM public.club_members
      WHERE club_id = club_announcements.club_id AND user_id = auth.uid()
    )
  );

-- CLUB APPLICATIONS
CREATE POLICY "Users can manage own applications" ON public.club_applications
  FOR ALL USING (auth.uid() = applicant_id) WITH CHECK (auth.uid() = applicant_id);
CREATE POLICY "Club presidents can view applications" ON public.club_applications
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.club_members
      WHERE club_id = club_applications.club_id
        AND user_id = auth.uid()
        AND role IN ('President', 'Vice President')
    )
  );

-- GOALS
CREATE POLICY "Users can CRUD own goals" ON public.goals
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- GOAL MILESTONES
CREATE POLICY "Users can CRUD own milestones" ON public.goal_milestones
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- SKILLS
CREATE POLICY "Users can CRUD own skills" ON public.skills
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
-- Public read so others can view profiles
CREATE POLICY "Anyone can read skills" ON public.skills FOR SELECT USING (TRUE);

-- ACHIEVEMENTS
CREATE POLICY "Users can read own achievements" ON public.achievements
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Service role can grant achievements" ON public.achievements
  FOR INSERT WITH CHECK (TRUE);

-- RESEARCH PAPERS
CREATE POLICY "Users can CRUD own papers" ON public.research_papers
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- SCHEDULED STUDY BLOCKS
CREATE POLICY "Users can CRUD own blocks" ON public.scheduled_study_blocks
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ONBOARDING
CREATE POLICY "Users can CRUD own onboarding" ON public.onboarding_responses
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- AGENT PREFERENCES
CREATE POLICY "Users can CRUD own agent prefs" ON public.agent_preferences
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ANALYTICS
CREATE POLICY "Users can read own analytics" ON public.analytics_snapshots
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Service role can write analytics" ON public.analytics_snapshots
  FOR ALL USING (auth.role() = 'service_role');


-- ============================================================
-- UPDATED_AT TRIGGERS — new tables
-- ============================================================
CREATE TRIGGER set_flashcard_decks_updated_at
  BEFORE UPDATE ON public.flashcard_decks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_flashcards_updated_at
  BEFORE UPDATE ON public.flashcards
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_clubs_updated_at
  BEFORE UPDATE ON public.clubs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_goals_updated_at
  BEFORE UPDATE ON public.goals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_skills_updated_at
  BEFORE UPDATE ON public.skills
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_onboarding_updated_at
  BEFORE UPDATE ON public.onboarding_responses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_agent_prefs_updated_at
  BEFORE UPDATE ON public.agent_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


-- ============================================================
-- REALTIME — enable for new live tables
-- ============================================================
DO $$
BEGIN
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.campus_posts;
  EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.club_announcements;
  EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.club_applications;
  EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.scheduled_study_blocks;
  EXCEPTION WHEN duplicate_object THEN NULL; END;
END$$;


-- ============================================================
-- SEED: Default clubs (safe to re-run — uses ON CONFLICT DO NOTHING)
-- ============================================================
INSERT INTO public.clubs (name, description, category, is_open) VALUES
  ('GDSC (Google Developer Student Club)', 'Build with Google technologies, learn & connect.', 'Tech', TRUE),
  ('ACM Student Chapter', 'Computing research, competitions and technical events.', 'Tech', TRUE),
  ('IEEE Student Branch', 'Advancing technology for humanity — workshops and seminars.', 'Tech', TRUE),
  ('E-Cell (Entrepreneurship Cell)', 'Nurturing startup culture and entrepreneurial thinking.', 'Business', TRUE),
  ('Cultural Fusion', 'Celebrating campus diversity through arts and culture.', 'Cultural', TRUE),
  ('Code & Coffee', 'Weekly informal coding sessions and pair-programming.', 'Tech', TRUE)
ON CONFLICT (name) DO NOTHING;


-- ============================================================
-- HELPER RPC: upsert_onboarding
-- Called after the 5-step wizard completes in /onboarding
-- ============================================================
CREATE OR REPLACE FUNCTION public.upsert_onboarding(
  p_user_id         UUID,
  p_selected_goals  TEXT[],
  p_focus_level     INT,
  p_memory_strength INT,
  p_creativity      INT,
  p_analytical      INT,
  p_enabled_agents  TEXT[],
  p_wake_time       TEXT,
  p_sleep_time      TEXT,
  p_peak_hours      TEXT
)
RETURNS VOID AS $$
BEGIN
  INSERT INTO public.onboarding_responses (
    user_id, selected_goals,
    focus_level, memory_strength, creativity, analytical,
    enabled_agents, wake_time, sleep_time, peak_hours,
    completed, completed_at
  )
  VALUES (
    p_user_id, p_selected_goals,
    p_focus_level, p_memory_strength, p_creativity, p_analytical,
    p_enabled_agents, p_wake_time, p_sleep_time, p_peak_hours,
    TRUE, NOW()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    selected_goals  = EXCLUDED.selected_goals,
    focus_level     = EXCLUDED.focus_level,
    memory_strength = EXCLUDED.memory_strength,
    creativity      = EXCLUDED.creativity,
    analytical      = EXCLUDED.analytical,
    enabled_agents  = EXCLUDED.enabled_agents,
    wake_time       = EXCLUDED.wake_time,
    sleep_time      = EXCLUDED.sleep_time,
    peak_hours      = EXCLUDED.peak_hours,
    completed       = TRUE,
    completed_at    = NOW(),
    updated_at      = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ============================================================
-- HELPER RPC: match_research_papers (pgvector semantic search)
-- ============================================================
CREATE OR REPLACE FUNCTION public.match_research_papers(
  p_user_id        UUID,
  query_embedding  VECTOR(1536),
  match_threshold  FLOAT DEFAULT 0.6,
  match_count      INT   DEFAULT 10
)
RETURNS TABLE (
  id         UUID,
  title      TEXT,
  authors    TEXT[],
  abstract   TEXT,
  venue      TEXT,
  year       INT,
  url        TEXT,
  tags       TEXT[],
  status     TEXT,
  similarity FLOAT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    rp.id, rp.title, rp.authors, rp.abstract, rp.venue,
    rp.year, rp.url, rp.tags, rp.status,
    1 - (rp.embedding <=> query_embedding) AS similarity
  FROM public.research_papers rp
  WHERE rp.user_id = p_user_id
    AND 1 - (rp.embedding <=> query_embedding) > match_threshold
  ORDER BY rp.embedding <=> query_embedding
  LIMIT match_count;
END;
$$ LANGUAGE plpgsql;



-- ============================================================
-- Migration 003: New Roles Support + Orbit Signals + Institution Verifications
-- Run: supabase db push  OR  paste into Supabase SQL editor
-- ============================================================

-- ── 1. orbit_signals ─────────────────────────────────────────────────────
-- Stores ARC MATCH profile broadcasts for recruiter/alumni discovery.
CREATE TABLE IF NOT EXISTS orbit_signals (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  signal_type    TEXT NOT NULL DEFAULT 'arc_match_broadcast',
  payload        JSONB NOT NULL DEFAULT '{}',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_orbit_signal UNIQUE (user_id, signal_type)
);

ALTER TABLE orbit_signals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own orbit signals"
  ON orbit_signals FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Recruiters and alumni can read open signals
CREATE POLICY "Recruiters/alumni can read broadcast signals"
  ON orbit_signals FOR SELECT
  USING (
    signal_type = 'arc_match_broadcast'
    AND EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
        AND role IN ('recruiter', 'alumni', 'mentor')
    )
  );

-- ── 2. institution_verifications ─────────────────────────────────────────
-- Pending teacher/club verification requests.
CREATE TABLE IF NOT EXISTS institution_verifications (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  institution_name     TEXT NOT NULL,
  institutional_email  TEXT NOT NULL,
  role                 TEXT NOT NULL CHECK (role IN ('teacher', 'club', 'alumni', 'mentor')),
  status               TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  submitted_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at          TIMESTAMPTZ,
  reviewer_note        TEXT,
  CONSTRAINT uq_institution_verification UNIQUE (user_id)
);

ALTER TABLE institution_verifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own verification"
  ON institution_verifications FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ── 3. wellness_snapshots ─────────────────────────────────────────────────
-- Live burnout + stress snapshots written by the Wellness Agent.
CREATE TABLE IF NOT EXISTS wellness_snapshots (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  burnout_score  FLOAT NOT NULL DEFAULT 0 CHECK (burnout_score BETWEEN 0 AND 1),
  stress_level   FLOAT NOT NULL DEFAULT 0 CHECK (stress_level BETWEEN 0 AND 1),
  advice         TEXT NOT NULL DEFAULT '',
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_wellness_snapshot UNIQUE (user_id)
);

ALTER TABLE wellness_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own wellness snapshot"
  ON wellness_snapshots FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Service role writes wellness snapshots"
  ON wellness_snapshots FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ── 4. mentor_sessions ───────────────────────────────────────────────────
-- Scheduled mentoring sessions between mentor and mentee.
CREATE TABLE IF NOT EXISTS mentor_sessions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id    UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  mentee_id    UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  topic        TEXT NOT NULL DEFAULT '',
  session_date DATE NOT NULL,
  session_time TIME NOT NULL,
  duration_min INTEGER NOT NULL DEFAULT 60,
  status       TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'completed', 'cancelled')),
  meet_link    TEXT,
  notes        TEXT,
  rating       FLOAT CHECK (rating BETWEEN 1 AND 5),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE mentor_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Mentor and mentee can manage sessions"
  ON mentor_sessions FOR ALL
  USING (auth.uid() = mentor_id OR auth.uid() = mentee_id)
  WITH CHECK (auth.uid() = mentor_id OR auth.uid() = mentee_id);

-- ── 5. Extend profiles table for new roles ────────────────────────────────
DO $$ BEGIN
  -- open_to_work flag used by ARC MATCH broadcast
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'open_to_work'
  ) THEN
    ALTER TABLE profiles ADD COLUMN open_to_work BOOLEAN NOT NULL DEFAULT false;
  END IF;

  -- verified flag set after institution_verification approved
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'verified'
  ) THEN
    ALTER TABLE profiles ADD COLUMN verified BOOLEAN NOT NULL DEFAULT false;
  END IF;
END $$;

-- ── 6. Realtime subscriptions ─────────────────────────────────────────────
DO $$ BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE orbit_signals;
  EXCEPTION WHEN OTHERS THEN NULL; END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE wellness_snapshots;
  EXCEPTION WHEN OTHERS THEN NULL; END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE mentor_sessions;
  EXCEPTION WHEN OTHERS THEN NULL; END;
END $$;

-- ── 7. Indexes ────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_orbit_signals_user ON orbit_signals(user_id);
CREATE INDEX IF NOT EXISTS idx_orbit_signals_type ON orbit_signals(signal_type);
CREATE INDEX IF NOT EXISTS idx_wellness_user ON wellness_snapshots(user_id);
CREATE INDEX IF NOT EXISTS idx_mentor_sessions_mentor ON mentor_sessions(mentor_id);
CREATE INDEX IF NOT EXISTS idx_mentor_sessions_mentee ON mentor_sessions(mentee_id);
CREATE INDEX IF NOT EXISTS idx_instverify_user ON institution_verifications(user_id);
CREATE INDEX IF NOT EXISTS idx_instverify_status ON institution_verifications(status);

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

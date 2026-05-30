-- ============================================================
-- ARC — FRESH SCHEMA FOR NEW SUPABASE PROJECT  (v3  2026)
-- Project: iciaqfqgipoakjndkpdi
-- Paste this entire file into: Supabase Dashboard → SQL Editor → Run
-- Includes ALL fixes from migrations 001–008:
--   • campus_posts: nullable user_id, extended types, author cols, agent_posted
--   • post_comments table (migration 007)
--   • flashcard_decks: agent_generated + last_studied columns
--   • research_papers.authors: TEXT[] (correct array type)
--   • Idempotent realtime setup (migration 008 pattern)
-- ============================================================


-- ============================================================
-- SECTION 1 — DROP EVERYTHING (CASCADE handles all FK deps)
-- ============================================================

DO $$ BEGIN
  BEGIN DROP TRIGGER IF EXISTS on_auth_user_created              ON auth.users;                   EXCEPTION WHEN undefined_table THEN NULL; END;
  BEGIN DROP TRIGGER IF EXISTS set_profiles_updated_at           ON public.profiles;               EXCEPTION WHEN undefined_table THEN NULL; END;
  BEGIN DROP TRIGGER IF EXISTS set_tasks_updated_at              ON public.tasks;                  EXCEPTION WHEN undefined_table THEN NULL; END;
  BEGIN DROP TRIGGER IF EXISTS set_planner_tasks_updated_at      ON public.planner_tasks;          EXCEPTION WHEN undefined_table THEN NULL; END;
  BEGIN DROP TRIGGER IF EXISTS set_flashcard_decks_updated_at    ON public.flashcard_decks;        EXCEPTION WHEN undefined_table THEN NULL; END;
  BEGIN DROP TRIGGER IF EXISTS set_flashcards_updated_at         ON public.flashcards;             EXCEPTION WHEN undefined_table THEN NULL; END;
  BEGIN DROP TRIGGER IF EXISTS set_clubs_updated_at              ON public.clubs;                  EXCEPTION WHEN undefined_table THEN NULL; END;
  BEGIN DROP TRIGGER IF EXISTS set_goals_updated_at              ON public.goals;                  EXCEPTION WHEN undefined_table THEN NULL; END;
  BEGIN DROP TRIGGER IF EXISTS set_skills_updated_at             ON public.skills;                 EXCEPTION WHEN undefined_table THEN NULL; END;
  BEGIN DROP TRIGGER IF EXISTS set_onboarding_updated_at         ON public.onboarding_responses;   EXCEPTION WHEN undefined_table THEN NULL; END;
  BEGIN DROP TRIGGER IF EXISTS set_agent_prefs_updated_at        ON public.agent_preferences;      EXCEPTION WHEN undefined_table THEN NULL; END;
  BEGIN DROP TRIGGER IF EXISTS set_agent_state_updated_at        ON public.agent_state;            EXCEPTION WHEN undefined_table THEN NULL; END;
  BEGIN DROP TRIGGER IF EXISTS sync_deck_count_insert            ON public.flashcards;             EXCEPTION WHEN undefined_table THEN NULL; END;
  BEGIN DROP TRIGGER IF EXISTS sync_deck_count_delete            ON public.flashcards;             EXCEPTION WHEN undefined_table THEN NULL; END;
  BEGIN DROP TRIGGER IF EXISTS sync_club_members_count           ON public.club_members;           EXCEPTION WHEN undefined_table THEN NULL; END;
END $$;

DROP TABLE IF EXISTS public.post_comments              CASCADE;
DROP TABLE IF EXISTS public.agent_state                CASCADE;
DROP TABLE IF EXISTS public.mentor_sessions            CASCADE;
DROP TABLE IF EXISTS public.institution_verifications  CASCADE;
DROP TABLE IF EXISTS public.orbit_signals              CASCADE;
DROP TABLE IF EXISTS public.wellness_snapshots         CASCADE;
DROP TABLE IF EXISTS public.analytics_snapshots        CASCADE;
DROP TABLE IF EXISTS public.agent_preferences          CASCADE;
DROP TABLE IF EXISTS public.onboarding_responses       CASCADE;
DROP TABLE IF EXISTS public.scheduled_study_blocks     CASCADE;
DROP TABLE IF EXISTS public.research_papers            CASCADE;
DROP TABLE IF EXISTS public.achievements               CASCADE;
DROP TABLE IF EXISTS public.skills                     CASCADE;
DROP TABLE IF EXISTS public.goal_milestones            CASCADE;
DROP TABLE IF EXISTS public.goals                      CASCADE;
DROP TABLE IF EXISTS public.club_applications          CASCADE;
DROP TABLE IF EXISTS public.club_announcements         CASCADE;
DROP TABLE IF EXISTS public.club_events                CASCADE;
DROP TABLE IF EXISTS public.club_members               CASCADE;
DROP TABLE IF EXISTS public.clubs                      CASCADE;
DROP TABLE IF EXISTS public.emails                     CASCADE;
DROP TABLE IF EXISTS public.flashcards                 CASCADE;
DROP TABLE IF EXISTS public.flashcard_decks            CASCADE;
DROP TABLE IF EXISTS public.study_sessions             CASCADE;
DROP TABLE IF EXISTS public.campus_posts               CASCADE;
DROP TABLE IF EXISTS public.daily_plan_entries         CASCADE;
DROP TABLE IF EXISTS public.planner_tasks              CASCADE;
DROP TABLE IF EXISTS public.notifications              CASCADE;
DROP TABLE IF EXISTS public.chat_messages              CASCADE;
DROP TABLE IF EXISTS public.opportunities              CASCADE;
DROP TABLE IF EXISTS public.tasks                      CASCADE;
DROP TABLE IF EXISTS public.profiles                   CASCADE;

DROP FUNCTION IF EXISTS public.handle_new_user()                                                CASCADE;
DROP FUNCTION IF EXISTS public.set_updated_at()                                                 CASCADE;
DROP FUNCTION IF EXISTS public.sync_deck_card_count()                                           CASCADE;
DROP FUNCTION IF EXISTS public.sync_club_member_count()                                         CASCADE;
DROP FUNCTION IF EXISTS public.match_opportunities(vector,float,int)                            CASCADE;
DROP FUNCTION IF EXISTS public.match_research_papers(uuid,vector,float,int)                     CASCADE;
DROP FUNCTION IF EXISTS public.upsert_onboarding(uuid,text[],int,int,int,int,text[],text,text,text) CASCADE;
DROP FUNCTION IF EXISTS _arc_add_realtime(text)                                                CASCADE;

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;


-- ============================================================
-- SECTION 2 — SHARED UTILITY FUNCTIONS
-- ============================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


-- ============================================================
-- SECTION 3 — PROFILES
-- ============================================================

CREATE TABLE public.profiles (
  id           UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name         TEXT,
  email        TEXT        UNIQUE,
  role         TEXT        NOT NULL DEFAULT 'student'
    CHECK (role IN ('student','faculty','teacher','club','alumni','mentor','recruiter','admin')),
  avatar_url   TEXT,
  bio          TEXT,
  university   TEXT,
  major        TEXT,
  year         INT,
  open_to_work BOOLEAN     NOT NULL DEFAULT FALSE,
  verified     BOOLEAN     NOT NULL DEFAULT FALSE,
  active       BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own profile"   ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Service role reads all"   ON public.profiles FOR SELECT USING (auth.role() = 'service_role');
CREATE POLICY "Teacher reads all students" ON public.profiles FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('teacher','faculty','admin')));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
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
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- ============================================================
-- SECTION 4 — PLANNER TASKS
-- ============================================================

CREATE TABLE public.planner_tasks (
  id            TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id       UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  date          DATE        NOT NULL DEFAULT CURRENT_DATE,
  time          TEXT        NOT NULL DEFAULT '09:00',
  title         TEXT        NOT NULL,
  description   TEXT,
  duration      INT         NOT NULL DEFAULT 30,
  agent         TEXT        NOT NULL DEFAULT 'manual',
  subject       TEXT,
  completed     BOOLEAN     NOT NULL DEFAULT FALSE,
  is_rest_block BOOLEAN     NOT NULL DEFAULT FALSE,
  priority      TEXT        NOT NULL DEFAULT 'important'
    CHECK (priority IN ('urgent-important','important','urgent','neither')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_planner_tasks_updated_at
  BEFORE UPDATE ON public.planner_tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_planner_tasks_user_date ON public.planner_tasks (user_id, date);
CREATE INDEX idx_planner_tasks_user_comp ON public.planner_tasks (user_id, completed);

ALTER TABLE public.planner_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own planner tasks"
  ON public.planner_tasks FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Service role CRUD planner tasks"
  ON public.planner_tasks FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');


-- ============================================================
-- SECTION 5 — CHAT MESSAGES
-- ============================================================

CREATE TABLE public.chat_messages (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  agent_id   TEXT        NOT NULL,
  role       TEXT        NOT NULL CHECK (role IN ('user','assistant','system')),
  content    TEXT        NOT NULL,
  metadata   JSONB       NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_chat_messages_user_agent ON public.chat_messages (user_id, agent_id, created_at DESC);

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own chat messages"
  ON public.chat_messages FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Service role all chat messages"
  ON public.chat_messages FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');


-- ============================================================
-- SECTION 6 — NOTIFICATIONS
-- ============================================================

CREATE TABLE public.notifications (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type       TEXT        NOT NULL DEFAULT 'agent'
    CHECK (type IN ('agent','deadline','opportunity','social','system')),
  agent_id   TEXT,
  title      TEXT        NOT NULL,
  body       TEXT        NOT NULL DEFAULT '',
  href       TEXT,
  data       JSONB       NOT NULL DEFAULT '{}',
  read       BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user_unread ON public.notifications (user_id, read, created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own notifications"
  ON public.notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users update own notifications"
  ON public.notifications FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Anyone inserts notifications"
  ON public.notifications FOR INSERT WITH CHECK (TRUE);


-- ============================================================
-- SECTION 7 — FLASHCARD DECKS + CARDS
-- NOTE: agent_generated + last_studied columns added vs v2
-- ============================================================

CREATE TABLE public.flashcard_decks (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title           TEXT        NOT NULL,
  subject         TEXT,
  color           TEXT        NOT NULL DEFAULT '#5B4EFF',
  card_count      INT         NOT NULL DEFAULT 0,
  agent_generated BOOLEAN     NOT NULL DEFAULT FALSE,
  last_studied    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_flashcard_decks_updated_at
  BEFORE UPDATE ON public.flashcard_decks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.flashcard_decks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own decks"
  ON public.flashcard_decks FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Service role all decks"
  ON public.flashcard_decks FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');


CREATE TABLE public.flashcards (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  deck_id     UUID        NOT NULL REFERENCES public.flashcard_decks(id) ON DELETE CASCADE,
  user_id     UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  front       TEXT        NOT NULL,
  back        TEXT        NOT NULL,
  ease_factor FLOAT       NOT NULL DEFAULT 2.5,
  interval    INT         NOT NULL DEFAULT 1,
  repetitions INT         NOT NULL DEFAULT 0,
  next_review DATE        NOT NULL DEFAULT CURRENT_DATE,
  last_rating INT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_flashcards_updated_at
  BEFORE UPDATE ON public.flashcards
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_flashcards_user_review ON public.flashcards (user_id, next_review);

ALTER TABLE public.flashcards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own cards"
  ON public.flashcards FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Service role all flashcards"
  ON public.flashcards FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

CREATE OR REPLACE FUNCTION public.sync_deck_card_count()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.flashcard_decks
  SET card_count = (
    SELECT COUNT(*) FROM public.flashcards
    WHERE deck_id = COALESCE(NEW.deck_id, OLD.deck_id)
  )
  WHERE id = COALESCE(NEW.deck_id, OLD.deck_id);
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER sync_deck_count_insert
  AFTER INSERT ON public.flashcards
  FOR EACH ROW EXECUTE FUNCTION public.sync_deck_card_count();
CREATE TRIGGER sync_deck_count_delete
  AFTER DELETE ON public.flashcards
  FOR EACH ROW EXECUTE FUNCTION public.sync_deck_card_count();


-- ============================================================
-- SECTION 8 — STUDY SESSIONS
-- ============================================================

CREATE TABLE public.study_sessions (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject      TEXT,
  duration_min INT         NOT NULL DEFAULT 25,
  session_type TEXT        NOT NULL DEFAULT 'pomodoro'
    CHECK (session_type IN ('pomodoro','flow','review')),
  completed    BOOLEAN     NOT NULL DEFAULT FALSE,
  started_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at     TIMESTAMPTZ
);

CREATE INDEX idx_study_sessions_user ON public.study_sessions (user_id, started_at DESC);

ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own study sessions"
  ON public.study_sessions FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);


-- ============================================================
-- SECTION 9 — OPPORTUNITIES  (pgvector semantic search)
-- ============================================================

CREATE TABLE public.opportunities (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  title        TEXT        NOT NULL,
  organization TEXT,
  description  TEXT,
  deadline     DATE,
  url          TEXT,
  tags         TEXT[]      NOT NULL DEFAULT '{}',
  type         TEXT        NOT NULL DEFAULT 'internship',
  location     TEXT,
  embedding    VECTOR(1536),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX opportunities_embedding_idx
  ON public.opportunities
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads opportunities"
  ON public.opportunities FOR SELECT USING (TRUE);
CREATE POLICY "Service role manages opportunities"
  ON public.opportunities FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

CREATE OR REPLACE FUNCTION public.match_opportunities(
  query_embedding VECTOR(1536),
  match_threshold FLOAT DEFAULT 0.7,
  match_count     INT   DEFAULT 10
)
RETURNS TABLE (
  id UUID, title TEXT, organization TEXT, description TEXT,
  deadline DATE, url TEXT, tags TEXT[], type TEXT, similarity FLOAT
)
LANGUAGE plpgsql AS $$
BEGIN
  RETURN QUERY
  SELECT o.id, o.title, o.organization, o.description,
         o.deadline, o.url, o.tags, o.type,
         1 - (o.embedding <=> query_embedding) AS similarity
  FROM public.opportunities o
  WHERE 1 - (o.embedding <=> query_embedding) > match_threshold
  ORDER BY o.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;


-- ============================================================
-- SECTION 10 — CAMPUS POSTS
-- FIXES vs v2:
--   • user_id nullable (agents can post without a user account)
--   • extended type CHECK (project, research, announcement, advice, opportunity)
--   • author_name, author_role, agent_posted columns
--   • service-role insert/update policies
-- ============================================================

CREATE TABLE public.campus_posts (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  -- NULL user_id = agent-sourced post
  user_id      UUID        REFERENCES public.profiles(id) ON DELETE SET NULL,
  type         TEXT        NOT NULL
    CHECK (type IN (
      'looking_for_team','collab','event','lost_found','general',
      'project','research','announcement','advice','opportunity'
    )),
  content      TEXT        NOT NULL,
  tags         TEXT[]      NOT NULL DEFAULT '{}',
  likes        INT         NOT NULL DEFAULT 0,
  author_name  TEXT,
  author_role  TEXT        NOT NULL DEFAULT 'student',
  agent_posted BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_campus_posts_created ON public.campus_posts (created_at DESC);

ALTER TABLE public.campus_posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads campus posts"
  ON public.campus_posts FOR SELECT USING (TRUE);
CREATE POLICY "Users insert own posts"
  ON public.campus_posts FOR INSERT
  WITH CHECK (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "Users update own posts"
  ON public.campus_posts FOR UPDATE
  USING (auth.uid() = user_id);
CREATE POLICY "Users delete own posts"
  ON public.campus_posts FOR DELETE
  USING (auth.uid() = user_id);
CREATE POLICY "Service role insert campus posts"
  ON public.campus_posts FOR INSERT
  WITH CHECK (auth.role() = 'service_role');
CREATE POLICY "Service role update campus posts"
  ON public.campus_posts FOR UPDATE
  USING (auth.role() = 'service_role');


-- ============================================================
-- SECTION 11 — POST COMMENTS  (added in migration 007)
-- ============================================================

CREATE TABLE public.post_comments (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id    UUID        NOT NULL REFERENCES public.campus_posts(id) ON DELETE CASCADE,
  -- NULL user_id = agent comment
  user_id    UUID        REFERENCES public.profiles(id) ON DELETE SET NULL,
  agent_id   TEXT,
  agent_name TEXT,
  content    TEXT        NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_post_comments_post ON public.post_comments (post_id, created_at);

ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads post comments"
  ON public.post_comments FOR SELECT USING (TRUE);
CREATE POLICY "Users insert own comments"
  ON public.post_comments FOR INSERT
  WITH CHECK (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "Users delete own comments"
  ON public.post_comments FOR DELETE
  USING (auth.uid() = user_id);
CREATE POLICY "Service role all on post_comments"
  ON public.post_comments FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');


-- ============================================================
-- SECTION 12 — EMAILS
-- ============================================================

CREATE TABLE public.emails (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id    UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  from_name   TEXT        NOT NULL DEFAULT '',
  from_email  TEXT        NOT NULL DEFAULT '',
  to_email    TEXT,
  subject     TEXT        NOT NULL DEFAULT '',
  body        TEXT,
  snippet     TEXT,
  category    TEXT        NOT NULL DEFAULT 'read'
    CHECK (category IN ('action','read','delegate','archive')),
  is_sent     BOOLEAN     NOT NULL DEFAULT FALSE,
  read        BOOLEAN     NOT NULL DEFAULT FALSE,
  priority    TEXT        NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('high','normal','low')),
  tags        TEXT[]      NOT NULL DEFAULT '{}',
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_emails_owner ON public.emails (owner_id, received_at DESC);

ALTER TABLE public.emails ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own emails"
  ON public.emails FOR ALL
  USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "Service role all emails"
  ON public.emails FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');


-- ============================================================
-- SECTION 13 — CLUBS, MEMBERS, EVENTS, ANNOUNCEMENTS, APPLICATIONS
-- ============================================================

CREATE TABLE public.clubs (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT        NOT NULL UNIQUE,
  description  TEXT,
  category     TEXT,
  logo_url     TEXT,
  cover_url    TEXT,
  member_count INT         NOT NULL DEFAULT 0,
  is_open      BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_clubs_updated_at
  BEFORE UPDATE ON public.clubs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads clubs"         ON public.clubs FOR SELECT USING (TRUE);
CREATE POLICY "Service role manages clubs" ON public.clubs FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');


CREATE TABLE public.club_members (
  id        UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id   UUID        NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  user_id   UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role      TEXT        NOT NULL DEFAULT 'Member'
    CHECK (role IN ('President','Vice President','Secretary','Treasurer','Core Member','Member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (club_id, user_id)
);

ALTER TABLE public.club_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads club members" ON public.club_members FOR SELECT USING (TRUE);
CREATE POLICY "Users join/leave clubs"
  ON public.club_members FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.sync_club_member_count()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.clubs
  SET member_count = (
    SELECT COUNT(*) FROM public.club_members
    WHERE club_id = COALESCE(NEW.club_id, OLD.club_id)
  )
  WHERE id = COALESCE(NEW.club_id, OLD.club_id);
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER sync_club_members_count
  AFTER INSERT OR DELETE ON public.club_members
  FOR EACH ROW EXECUTE FUNCTION public.sync_club_member_count();


CREATE TABLE public.club_events (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id     UUID        NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  created_by  UUID        NOT NULL REFERENCES public.profiles(id),
  title       TEXT        NOT NULL,
  description TEXT,
  location    TEXT,
  event_type  TEXT        NOT NULL DEFAULT 'meetup'
    CHECK (event_type IN ('meetup','workshop','competition','social','hackathon','other')),
  starts_at   TIMESTAMPTZ NOT NULL,
  ends_at     TIMESTAMPTZ,
  capacity    INT,
  rsvp_count  INT         NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.club_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads events" ON public.club_events FOR SELECT USING (TRUE);
CREATE POLICY "Club members create events"
  ON public.club_events FOR INSERT WITH CHECK (
    auth.uid() = created_by AND
    EXISTS (SELECT 1 FROM public.club_members WHERE club_id = club_events.club_id AND user_id = auth.uid())
  );


CREATE TABLE public.club_announcements (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id    UUID        NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  author_id  UUID        NOT NULL REFERENCES public.profiles(id),
  title      TEXT        NOT NULL,
  body       TEXT,
  target     TEXT        NOT NULL DEFAULT 'both'
    CHECK (target IN ('campus','open','both')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.club_announcements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads announcements" ON public.club_announcements FOR SELECT USING (TRUE);
CREATE POLICY "Club members post announcements"
  ON public.club_announcements FOR INSERT WITH CHECK (
    auth.uid() = author_id AND
    EXISTS (SELECT 1 FROM public.club_members WHERE club_id = club_announcements.club_id AND user_id = auth.uid())
  );


CREATE TABLE public.club_applications (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id      UUID        NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  applicant_id UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status       TEXT        NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','accepted','rejected')),
  message      TEXT,
  applied_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at  TIMESTAMPTZ,
  UNIQUE (club_id, applicant_id)
);

ALTER TABLE public.club_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own applications"
  ON public.club_applications FOR ALL
  USING (auth.uid() = applicant_id) WITH CHECK (auth.uid() = applicant_id);
CREATE POLICY "Club presidents view applications"
  ON public.club_applications FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.club_members
      WHERE club_id = club_applications.club_id
        AND user_id = auth.uid()
        AND role IN ('President','Vice President')
    )
  );


-- ============================================================
-- SECTION 14 — GOALS + MILESTONES
-- ============================================================

CREATE TABLE public.goals (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title       TEXT        NOT NULL,
  description TEXT,
  category    TEXT        NOT NULL DEFAULT 'academic'
    CHECK (category IN ('academic','career','skill','wellness','social','other')),
  status      TEXT        NOT NULL DEFAULT 'active'
    CHECK (status IN ('active','completed','paused','abandoned')),
  progress    INT         NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  target_date DATE,
  color       TEXT        NOT NULL DEFAULT '#5B4EFF',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_goals_updated_at
  BEFORE UPDATE ON public.goals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own goals"
  ON public.goals FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Service role all goals"
  ON public.goals FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');


CREATE TABLE public.goal_milestones (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id    UUID        NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  user_id    UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title      TEXT        NOT NULL,
  completed  BOOLEAN     NOT NULL DEFAULT FALSE,
  due_date   DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.goal_milestones ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own milestones"
  ON public.goal_milestones FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);


-- ============================================================
-- SECTION 15 — SKILLS
-- ============================================================

CREATE TABLE public.skills (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name       TEXT        NOT NULL,
  category   TEXT        NOT NULL DEFAULT 'technical'
    CHECK (category IN ('technical','soft','language','tool','domain')),
  level      INT         NOT NULL DEFAULT 50 CHECK (level BETWEEN 0 AND 100),
  verified   BOOLEAN     NOT NULL DEFAULT FALSE,
  source     TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, name)
);

CREATE TRIGGER set_skills_updated_at
  BEFORE UPDATE ON public.skills
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own skills" ON public.skills FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Anyone reads skills"   ON public.skills FOR SELECT USING (TRUE);


-- ============================================================
-- SECTION 16 — ACHIEVEMENTS / BADGES
-- ============================================================

CREATE TABLE public.achievements (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title       TEXT        NOT NULL,
  description TEXT,
  badge_emoji TEXT        NOT NULL DEFAULT '🏆',
  category    TEXT        NOT NULL DEFAULT 'academic',
  earned_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata    JSONB       NOT NULL DEFAULT '{}'
);

ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own achievements"      ON public.achievements FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Service role grants achievements" ON public.achievements FOR INSERT WITH CHECK (TRUE);


-- ============================================================
-- SECTION 17 — RESEARCH PAPERS  (pgvector; authors = TEXT[])
-- ============================================================

CREATE TABLE public.research_papers (
  id        UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id   UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title     TEXT        NOT NULL,
  authors   TEXT[]      NOT NULL DEFAULT '{}',
  abstract  TEXT,
  venue     TEXT,
  year      INT,
  url       TEXT,
  doi       TEXT,
  tags      TEXT[]      NOT NULL DEFAULT '{}',
  notes     TEXT,
  status    TEXT        NOT NULL DEFAULT 'saved'
    CHECK (status IN ('saved','reading','read','cited')),
  embedding VECTOR(1536),
  saved_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX research_papers_embedding_idx
  ON public.research_papers
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 50);

ALTER TABLE public.research_papers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own papers"
  ON public.research_papers FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Service role all papers"
  ON public.research_papers FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

CREATE OR REPLACE FUNCTION public.match_research_papers(
  p_user_id       UUID,
  query_embedding VECTOR(1536),
  match_threshold FLOAT DEFAULT 0.6,
  match_count     INT   DEFAULT 10
)
RETURNS TABLE (
  id UUID, title TEXT, authors TEXT[], abstract TEXT,
  venue TEXT, year INT, url TEXT, tags TEXT[], status TEXT, similarity FLOAT
)
LANGUAGE plpgsql AS $$
BEGIN
  RETURN QUERY
  SELECT rp.id, rp.title, rp.authors, rp.abstract, rp.venue,
         rp.year, rp.url, rp.tags, rp.status,
         1 - (rp.embedding <=> query_embedding) AS similarity
  FROM public.research_papers rp
  WHERE rp.user_id = p_user_id
    AND 1 - (rp.embedding <=> query_embedding) > match_threshold
  ORDER BY rp.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;


-- ============================================================
-- SECTION 18 — SCHEDULED STUDY BLOCKS
-- ============================================================

CREATE TABLE public.scheduled_study_blocks (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject      TEXT        NOT NULL,
  topic        TEXT,
  block_type   TEXT        NOT NULL DEFAULT 'Review'
    CHECK (block_type IN ('Review','Practice','Mock Exam','Flashcards')),
  duration_min INT         NOT NULL DEFAULT 50,
  scheduled_at TIMESTAMPTZ,
  completed    BOOLEAN     NOT NULL DEFAULT FALSE,
  notes        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.scheduled_study_blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own study blocks"
  ON public.scheduled_study_blocks FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);


-- ============================================================
-- SECTION 19 — ONBOARDING / COGNITIVE FINGERPRINT
-- ============================================================

CREATE TABLE public.onboarding_responses (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
  selected_goals   TEXT[]      NOT NULL DEFAULT '{}',
  focus_level      INT         NOT NULL DEFAULT 50,
  memory_strength  INT         NOT NULL DEFAULT 50,
  creativity       INT         NOT NULL DEFAULT 50,
  analytical       INT         NOT NULL DEFAULT 50,
  enabled_agents   TEXT[]      NOT NULL DEFAULT '{}',
  wake_time        TEXT,
  sleep_time       TEXT,
  peak_hours       TEXT,
  completed        BOOLEAN     NOT NULL DEFAULT FALSE,
  completed_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_onboarding_updated_at
  BEFORE UPDATE ON public.onboarding_responses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.onboarding_responses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own onboarding"
  ON public.onboarding_responses FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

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
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER AS $$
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
$$;


-- ============================================================
-- SECTION 20 — AGENT PREFERENCES
-- ============================================================

CREATE TABLE public.agent_preferences (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  agent_id   TEXT        NOT NULL,
  active     BOOLEAN     NOT NULL DEFAULT TRUE,
  config     JSONB       NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, agent_id)
);

CREATE TRIGGER set_agent_prefs_updated_at
  BEFORE UPDATE ON public.agent_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.agent_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own agent prefs"
  ON public.agent_preferences FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);


-- ============================================================
-- SECTION 21 — ANALYTICS SNAPSHOTS
-- ============================================================

CREATE TABLE public.analytics_snapshots (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  snapshot_date       DATE        NOT NULL DEFAULT CURRENT_DATE,
  study_hours         FLOAT       NOT NULL DEFAULT 0,
  tasks_completed     INT         NOT NULL DEFAULT 0,
  focus_score         INT         NOT NULL DEFAULT 0,
  wellness_score      INT         NOT NULL DEFAULT 0,
  sessions_count      INT         NOT NULL DEFAULT 0,
  chat_messages_count INT         NOT NULL DEFAULT 0,
  metadata            JSONB       NOT NULL DEFAULT '{}',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, snapshot_date)
);

ALTER TABLE public.analytics_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own analytics"      ON public.analytics_snapshots FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Service role writes analytics" ON public.analytics_snapshots FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');


-- ============================================================
-- SECTION 22 — WELLNESS SNAPSHOTS
-- ============================================================

CREATE TABLE public.wellness_snapshots (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  burnout_score FLOAT       NOT NULL DEFAULT 0 CHECK (burnout_score BETWEEN 0 AND 1),
  stress_level  FLOAT       NOT NULL DEFAULT 0 CHECK (stress_level BETWEEN 0 AND 1),
  advice        TEXT        NOT NULL DEFAULT '',
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_wellness_snapshot UNIQUE (user_id)
);

ALTER TABLE public.wellness_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own wellness"      ON public.wellness_snapshots FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Service role writes wellness" ON public.wellness_snapshots FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');


-- ============================================================
-- SECTION 23 — ORBIT SIGNALS  (Arc Match broadcasts)
-- ============================================================

CREATE TABLE public.orbit_signals (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  signal_type TEXT        NOT NULL DEFAULT 'arc_match_broadcast',
  payload     JSONB       NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_orbit_signal UNIQUE (user_id, signal_type)
);

CREATE INDEX idx_orbit_signals_user ON public.orbit_signals (user_id);
CREATE INDEX idx_orbit_signals_type ON public.orbit_signals (signal_type);

ALTER TABLE public.orbit_signals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own orbit signals" ON public.orbit_signals
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Recruiters/alumni read broadcasts" ON public.orbit_signals
  FOR SELECT USING (
    signal_type = 'arc_match_broadcast' AND
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('recruiter','alumni','mentor'))
  );


-- ============================================================
-- SECTION 24 — INSTITUTION VERIFICATIONS
-- ============================================================

CREATE TABLE public.institution_verifications (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  institution_name    TEXT        NOT NULL,
  institutional_email TEXT        NOT NULL,
  role                TEXT        NOT NULL
    CHECK (role IN ('teacher','club','alumni','mentor')),
  status              TEXT        NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected')),
  submitted_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at         TIMESTAMPTZ,
  reviewer_note       TEXT,
  CONSTRAINT uq_institution_verification UNIQUE (user_id)
);

CREATE INDEX idx_instverify_status ON public.institution_verifications (status);

ALTER TABLE public.institution_verifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own verification"
  ON public.institution_verifications FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);


-- ============================================================
-- SECTION 25 — MENTOR SESSIONS
-- ============================================================

CREATE TABLE public.mentor_sessions (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id    UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mentee_id    UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  topic        TEXT        NOT NULL DEFAULT '',
  session_date DATE        NOT NULL,
  session_time TIME        NOT NULL,
  duration_min INT         NOT NULL DEFAULT 60,
  status       TEXT        NOT NULL DEFAULT 'upcoming'
    CHECK (status IN ('upcoming','completed','cancelled')),
  meet_link    TEXT,
  notes        TEXT,
  rating       FLOAT       CHECK (rating BETWEEN 1 AND 5),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_mentor_sessions_mentor ON public.mentor_sessions (mentor_id);
CREATE INDEX idx_mentor_sessions_mentee ON public.mentor_sessions (mentee_id);

ALTER TABLE public.mentor_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Mentor and mentee manage sessions"
  ON public.mentor_sessions FOR ALL
  USING (auth.uid() = mentor_id OR auth.uid() = mentee_id)
  WITH CHECK (auth.uid() = mentor_id OR auth.uid() = mentee_id);


-- ============================================================
-- SECTION 26 — AGENT STATE  (Supabase KV — replaces Redis)
-- ============================================================

CREATE TABLE public.agent_state (
  key         TEXT        PRIMARY KEY,
  value       JSONB       NOT NULL DEFAULT '{}',
  expires_at  TIMESTAMPTZ,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_agent_state_expires ON public.agent_state (expires_at)
  WHERE expires_at IS NOT NULL;

ALTER TABLE public.agent_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role manages agent state"
  ON public.agent_state FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

CREATE TRIGGER set_agent_state_updated_at
  BEFORE UPDATE ON public.agent_state
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


-- ============================================================
-- SECTION 27 — REALTIME SUBSCRIPTIONS (idempotent helper)
-- ============================================================

CREATE OR REPLACE FUNCTION _arc_add_realtime(tbl text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = tbl
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = tbl
  ) THEN
    EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %I', tbl);
  END IF;
END $$;

SELECT _arc_add_realtime('notifications');
SELECT _arc_add_realtime('planner_tasks');
SELECT _arc_add_realtime('chat_messages');
SELECT _arc_add_realtime('campus_posts');
SELECT _arc_add_realtime('post_comments');
SELECT _arc_add_realtime('flashcard_decks');
SELECT _arc_add_realtime('flashcards');
SELECT _arc_add_realtime('research_papers');
SELECT _arc_add_realtime('opportunities');
SELECT _arc_add_realtime('agent_state');
SELECT _arc_add_realtime('profiles');
SELECT _arc_add_realtime('club_announcements');
SELECT _arc_add_realtime('club_applications');
SELECT _arc_add_realtime('scheduled_study_blocks');
SELECT _arc_add_realtime('orbit_signals');
SELECT _arc_add_realtime('wellness_snapshots');
SELECT _arc_add_realtime('mentor_sessions');

DROP FUNCTION IF EXISTS _arc_add_realtime(text);


-- ============================================================
-- SECTION 28 — SEED DATA
-- ============================================================

INSERT INTO public.clubs (name, description, category, is_open) VALUES
  ('GDSC (Google Developer Student Club)', 'Build with Google technologies, learn & connect.',           'Tech',     TRUE),
  ('ACM Student Chapter',                  'Computing research, competitions and technical events.',      'Tech',     TRUE),
  ('IEEE Student Branch',                  'Advancing technology for humanity — workshops and seminars.','Tech',     TRUE),
  ('E-Cell (Entrepreneurship Cell)',       'Nurturing startup culture and entrepreneurial thinking.',     'Business', TRUE),
  ('Cultural Fusion',                      'Celebrating campus diversity through arts and culture.',      'Cultural', TRUE),
  ('Code & Coffee',                        'Weekly informal coding sessions and pair-programming.',       'Tech',     TRUE)
ON CONFLICT (name) DO NOTHING;


-- ============================================================
-- DONE ✓  (30 tables)
-- profiles, planner_tasks, chat_messages, notifications,
-- flashcard_decks, flashcards, study_sessions, opportunities,
-- campus_posts, post_comments, emails, clubs, club_members,
-- club_events, club_announcements, club_applications,
-- goals, goal_milestones, skills, achievements,
-- research_papers, scheduled_study_blocks,
-- onboarding_responses, agent_preferences,
-- analytics_snapshots, wellness_snapshots, orbit_signals,
-- institution_verifications, mentor_sessions, agent_state
--
-- HOW TO USE:
--   1. Supabase Dashboard → SQL Editor → New query
--   2. Paste the ENTIRE file → Run
--   3. Set SUPABASE_SERVICE_ROLE_KEY in arc-app/.env.local
-- ============================================================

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

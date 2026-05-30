-- ============================================================================
-- 008_enable_realtime_all_tables.sql
-- Enable Supabase Realtime on all ARC tables so the UI gets live updates.
-- Safe to re-run: skips tables already in the publication or not yet created.
-- Run this in Supabase Dashboard → SQL Editor
-- ============================================================================

-- Helper: add a table to supabase_realtime only if it exists AND is not already a member.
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

SELECT _arc_add_realtime('planner_tasks');
SELECT _arc_add_realtime('flashcard_decks');
SELECT _arc_add_realtime('flashcards');
SELECT _arc_add_realtime('chat_messages');
SELECT _arc_add_realtime('notifications');
SELECT _arc_add_realtime('campus_posts');
SELECT _arc_add_realtime('post_comments');
SELECT _arc_add_realtime('research_papers');
SELECT _arc_add_realtime('opportunities');
SELECT _arc_add_realtime('agent_state');
SELECT _arc_add_realtime('profiles');

DROP FUNCTION IF EXISTS _arc_add_realtime(text);

-- ============================================================================
-- Verify: SELECT tablename FROM pg_publication_tables WHERE pubname = 'supabase_realtime';
-- ============================================================================

-- ============================================================================
-- QuizVerse — Incremental Rollback / Restoration for Local Quiz Grading
-- ============================================================================
-- Purpose:
--   Safely restores client-side `quiz_attempts` INSERT permissions and RLS
--   policies so authenticated users can sync locally graded quiz attempts
--   directly via Supabase without Edge Functions (`start-quiz` / `grade-quiz`).
--
-- Safety guarantees:
--   - Idempotent: safe to run multiple times.
--   - Non-destructive: preserves all existing `profiles`, `quiz_attempts`,
--     `user_mistakes`, and `leaderboard_stats` data.
--   - User-isolated: users can only SELECT and INSERT their own attempts;
--     UPDATE and DELETE remain disallowed for `authenticated`.
--   - Does NOT expose client grading as tamper-proof; relies on user-scoped RLS.
-- ============================================================================

begin;

-- Ensure RLS remains enabled on quiz_attempts and leaderboard_stats
alter table if exists public.quiz_attempts enable row level security;
alter table if exists public.leaderboard_stats enable row level security;

-- Reset minimal table grants on public.quiz_attempts:
-- Keep public and anon blocked, allow authenticated only SELECT and INSERT.
revoke all on public.quiz_attempts from public, anon, authenticated;
grant select, insert on public.quiz_attempts to authenticated;

-- Users can view only their own quiz attempts
drop policy if exists "Users can view own quiz attempts" on public.quiz_attempts;
create policy "Users can view own quiz attempts"
  on public.quiz_attempts
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Users can insert only their own quiz attempts with valid non-null counts
drop policy if exists "Users can insert own quiz attempts" on public.quiz_attempts;
create policy "Users can insert own quiz attempts"
  on public.quiz_attempts
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and correct_count is not null
    and total_questions is not null
  );

-- Ensure authenticated users can continue reading the leaderboard
grant select on public.leaderboard_stats to authenticated;
drop policy if exists "Authenticated users can view leaderboard" on public.leaderboard_stats;
create policy "Authenticated users can view leaderboard"
  on public.leaderboard_stats
  for select
  to authenticated
  using (true);

commit;

-- ============================================================================
-- Optional Non-Core Cleanup (NOT run automatically):
-- If you previously executed `stage8e_migration.sql` and want to remove the
-- unused Stage 8E server-question/session tables after confirming this script
-- works, you may uncomment and run:
--
--   drop table if exists public.quiz_sessions;
--   drop table if exists public.quiz_questions;
-- ============================================================================

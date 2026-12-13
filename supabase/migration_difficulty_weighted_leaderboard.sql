-- ============================================================================
-- QuizVerse — Difficulty-Weighted Leaderboard Scoring Migration
-- ============================================================================
-- Purpose:
--   1. Introduces difficulty-based leaderboard point multipliers in PostgreSQL:
--        - Easy:   1.0x
--        - Medium: 1.5x
--        - Hard:   2.0x
--      Formula: weighted_points = round(score * difficulty_multiplier)
--   2. Updates `public.calculate_quiz_attempt_points()` so all new/updated
--      `quiz_attempts` automatically receive difficulty-weighted `points_earned`
--      while preserving `score`, `correct_count`, `total_questions`, and
--      legacy rows (`correct_count IS NULL`).
--   3. Safely recalculates historical `quiz_attempts.points_earned` and
--      reconciles `public.leaderboard_stats.total_points` so existing users'
--      points are fairly converted to the new scoring scale without resetting
--      or mixing old/new point systems.
--
-- Safety guarantees:
--   - Transactional & idempotent: safe to run multiple times.
--   - Does NOT modify auth, RLS policies, grants, `profiles`, or `user_mistakes`.
--   - Preserves `correct_count`, `total_questions`, `score` percentage, and
--     legacy rows with `correct_count IS NULL`.
-- ============================================================================

begin;

-- 1. Difficulty normalization & multiplier helpers
create or replace function public.normalize_quiz_difficulty(p_difficulty text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case lower(btrim(coalesce(p_difficulty, '')))
    when 'easy' then 'Easy'
    when 'medium' then 'Medium'
    when 'hard' then 'Hard'
    else null
  end;
$$;

create or replace function public.get_difficulty_multiplier(p_difficulty text)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case lower(btrim(coalesce(p_difficulty, '')))
    when 'easy' then 1.0
    when 'medium' then 1.5
    when 'hard' then 2.0
    else 1.0
  end;
$$;

-- 2. Update server-side trigger function on public.quiz_attempts
create or replace function public.calculate_quiz_attempt_points()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_normalized_difficulty text;
  v_multiplier numeric;
begin
  new.completed_at := coalesce(new.completed_at, now());

  v_normalized_difficulty := public.normalize_quiz_difficulty(new.difficulty);
  if v_normalized_difficulty is not null then
    new.difficulty := v_normalized_difficulty;
  end if;

  if new.correct_count is not null and new.total_questions is not null and new.total_questions > 0 then
    new.score := round((new.correct_count::numeric / new.total_questions::numeric) * 100)::integer;
    if v_normalized_difficulty is not null then
      v_multiplier := public.get_difficulty_multiplier(v_normalized_difficulty);
      new.points_earned := round(new.score::numeric * v_multiplier)::integer;
    else
      new.points_earned := 0;
    end if;
  else
    new.points_earned := 0;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_quiz_attempts_calculate_points on public.quiz_attempts;
create trigger trg_quiz_attempts_calculate_points
  before insert or update on public.quiz_attempts
  for each row
  execute function public.calculate_quiz_attempt_points();

-- 3. Safely recalculate existing quiz attempts with valid counts so historical
--    points match the new difficulty-weighted scoring formula.
update public.quiz_attempts qa
set
  difficulty = coalesce(public.normalize_quiz_difficulty(qa.difficulty), qa.difficulty),
  score = round((qa.correct_count::numeric / qa.total_questions::numeric) * 100)::integer,
  points_earned = round(
    round((qa.correct_count::numeric / qa.total_questions::numeric) * 100)::numeric *
    public.get_difficulty_multiplier(qa.difficulty)
  )::integer
where
  qa.correct_count is not null
  and qa.total_questions is not null
  and qa.total_questions > 0
  and public.normalize_quiz_difficulty(qa.difficulty) is not null
  and (
    qa.difficulty is distinct from coalesce(public.normalize_quiz_difficulty(qa.difficulty), qa.difficulty)
    or qa.score is distinct from round((qa.correct_count::numeric / qa.total_questions::numeric) * 100)::integer
    or qa.points_earned is distinct from round(
      round((qa.correct_count::numeric / qa.total_questions::numeric) * 100)::numeric *
      public.get_difficulty_multiplier(qa.difficulty)
    )::integer
  );

-- 4. Reconcile public.leaderboard_stats from recalculated quiz_attempts
insert into public.leaderboard_stats as ls (
  user_id,
  display_name,
  course_label,
  avatar_url,
  quizzes_taken,
  avg_score,
  highest_score,
  total_points,
  updated_at
)
select
  p.id as user_id,
  p.display_name,
  public.derive_course_label(
    p.course,
    p.stream,
    p.class_group,
    p.other_education,
    p.education_level
  ) as course_label,
  p.avatar_url,
  coalesce(agg.quizzes_taken, 0) as quizzes_taken,
  coalesce(agg.avg_score, 0) as avg_score,
  coalesce(agg.highest_score, 0) as highest_score,
  coalesce(agg.total_points, 0) as total_points,
  now() as updated_at
from public.profiles p
left join (
  select
    qa.user_id,
    count(*)::integer as quizzes_taken,
    round(avg(qa.score))::integer as avg_score,
    max(qa.score)::integer as highest_score,
    sum(qa.points_earned)::bigint as total_points
  from public.quiz_attempts qa
  group by qa.user_id
) agg
  on agg.user_id = p.id
on conflict (user_id) do update
set
  display_name = excluded.display_name,
  course_label = excluded.course_label,
  avatar_url = excluded.avatar_url,
  quizzes_taken = excluded.quizzes_taken,
  avg_score = excluded.avg_score,
  highest_score = excluded.highest_score,
  total_points = excluded.total_points,
  updated_at = now()
where
  ls.display_name is distinct from excluded.display_name
  or ls.course_label is distinct from excluded.course_label
  or ls.avatar_url is distinct from excluded.avatar_url
  or ls.quizzes_taken is distinct from excluded.quizzes_taken
  or ls.avg_score is distinct from excluded.avg_score
  or ls.highest_score is distinct from excluded.highest_score
  or ls.total_points is distinct from excluded.total_points;

commit;

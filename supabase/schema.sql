-- ============================================================================
-- QuizVerse - Initial Supabase PostgreSQL Schema, Triggers, RLS & Realtime
-- ============================================================================
-- Safe to execute on a new Supabase project via the Supabase SQL Editor.
-- Does not store private email addresses in public tables.
-- ============================================================================

-- Enable pgcrypto for gen_random_uuid() if not already enabled
create extension if not exists pgcrypto with schema extensions;

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- 1.1 Student Profiles (1:1 with auth.users; private to each student)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) > 0),
  age integer check (age is null or (age >= 5 and age <= 99)),
  education_level text not null default '' check (
    lower(education_level) in ('', 'school', 'undergraduate', 'postgraduate', 'diploma', 'other')
  ),
  class_group text not null default '',
  stream text not null default '',
  stream_sub text not null default '',
  course text not null default '',
  year text not null default '',
  semester text not null default '',
  other_education text not null default '',
  skill_level text not null default '' check (
    lower(skill_level) in ('', 'beginner', 'intermediate', 'advanced')
  ),
  goals text[] not null default '{}',
  interests text[] not null default '{}',
  personalized_categories text[] not null default '{}',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 1.2 Completed Quiz Attempts
-- Note: correct_count and total_questions may both be NULL only for legacy
-- localStorage-migrated attempts whose exact counts cannot be recovered.
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  subject text not null check (char_length(btrim(subject)) > 0),
  difficulty text not null check (difficulty in ('Easy', 'Medium', 'Hard')),
  correct_count integer,
  total_questions integer,
  score integer not null check (score >= 0 and score <= 100),
  points_earned integer not null default 0 check (points_earned >= 0),
  completed_at timestamptz not null default now(),
  constraint quiz_attempts_counts_check check (
    (correct_count is null and total_questions is null)
    or (
      correct_count is not null
      and total_questions is not null
      and total_questions > 0
      and correct_count >= 0
      and correct_count <= total_questions
    )
  )
);

create index if not exists idx_quiz_attempts_user_completed
  on public.quiz_attempts (user_id, completed_at desc);

create index if not exists idx_quiz_attempts_user_subject
  on public.quiz_attempts (user_id, subject);

-- 1.3 User Mistakes (per-user deduplicated by question_key)
create table if not exists public.user_mistakes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  question_key text not null check (char_length(btrim(question_key)) > 0),
  subject text not null default '',
  difficulty text not null default '' check (
    lower(difficulty) in ('', 'easy', 'medium', 'hard')
  ),
  question text not null check (char_length(btrim(question)) > 0),
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  correct_answer text not null default '',
  your_answer text not null default '',
  explanation text not null default '',
  wrong_count integer not null default 1 check (wrong_count >= 1),
  last_wrong timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_mistakes_user_question_unique unique (user_id, question_key)
);

create index if not exists idx_user_mistakes_user_last_wrong
  on public.user_mistakes (user_id, last_wrong desc);

-- 1.4 Public Leaderboard Projection (read-only for authenticated users; trigger-managed)
create table if not exists public.leaderboard_stats (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  display_name text not null,
  course_label text not null default 'Student',
  avatar_url text,
  quizzes_taken integer not null default 0 check (quizzes_taken >= 0),
  avg_score integer not null default 0 check (avg_score >= 0 and avg_score <= 100),
  highest_score integer not null default 0 check (highest_score >= 0 and highest_score <= 100),
  total_points bigint not null default 0 check (total_points >= 0),
  updated_at timestamptz not null default now()
);

create index if not exists idx_leaderboard_stats_ranking
  on public.leaderboard_stats (total_points desc, avg_score desc, quizzes_taken desc, user_id asc);

-- ============================================================================
-- 2. HELPER FUNCTIONS & TRIGGERS
-- ============================================================================

-- 2.1 Generic updated_at timestamp maintainer (preserves immutable created_at)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

drop trigger if exists trg_user_mistakes_updated_at on public.user_mistakes;
create trigger trg_user_mistakes_updated_at
  before update on public.user_mistakes
  for each row
  execute function public.set_updated_at();

-- 2.2 Derive a clean course/program label for leaderboard display
create or replace function public.derive_course_label(
  p_course text,
  p_stream text,
  p_class_group text,
  p_other_education text,
  p_education_level text
)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    nullif(btrim(p_course), ''),
    nullif(btrim(p_stream), ''),
    nullif(btrim(p_class_group), ''),
    nullif(btrim(p_other_education), ''),
    nullif(initcap(btrim(p_education_level)), ''),
    'Student'
  );
$$;

-- 2.3 Difficulty normalization & multiplier helpers for weighted leaderboard points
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

-- 2.4 Server-side points & score calculation on quiz attempt insert/update
-- Computes percentage score (0-100) and difficulty-weighted leaderboard points:
--   Easy = 1.0x, Medium = 1.5x, Hard = 2.0x
--   weighted_points = round(score * difficulty_multiplier)
-- Legacy migrated rows (correct_count IS NULL) keep their historical score
-- and receive 0 points rather than inventing correct_count values.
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

-- 2.4 Sync leaderboard_stats when a student's profile is created or updated
create or replace function public.sync_leaderboard_on_profile_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_course_label text;
begin
  v_course_label := public.derive_course_label(
    new.course,
    new.stream,
    new.class_group,
    new.other_education,
    new.education_level
  );

  insert into public.leaderboard_stats (
    user_id,
    display_name,
    course_label,
    avatar_url,
    updated_at
  )
  values (
    new.id,
    new.display_name,
    v_course_label,
    new.avatar_url,
    now()
  )
  on conflict (user_id) do update
  set
    display_name = excluded.display_name,
    course_label = excluded.course_label,
    avatar_url = excluded.avatar_url,
    updated_at = now();

  return new;
end;
$$;

revoke all on function public.sync_leaderboard_on_profile_change()
  from public, anon, authenticated;

drop trigger if exists trg_profiles_sync_leaderboard on public.profiles;
create trigger trg_profiles_sync_leaderboard
  after insert or update of
    display_name,
    education_level,
    class_group,
    stream,
    course,
    other_education,
    avatar_url
  on public.profiles
  for each row
  execute function public.sync_leaderboard_on_profile_change();

-- 2.5 Recalculate leaderboard_stats aggregates when quiz_attempts change
create or replace function public.sync_leaderboard_on_attempt_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_user_ids uuid[];
begin
  if tg_op = 'INSERT' then
    v_user_ids := array[new.user_id];

  elsif tg_op = 'DELETE' then
    v_user_ids := array[old.user_id];

  elsif old.user_id is distinct from new.user_id then
    v_user_ids := array[old.user_id, new.user_id];

  else
    v_user_ids := array[new.user_id];
  end if;

  foreach v_user_id in array v_user_ids
  loop
    update public.leaderboard_stats ls
    set
      quizzes_taken = agg.quizzes_taken,
      avg_score = agg.avg_score,
      highest_score = agg.highest_score,
      total_points = agg.total_points,
      updated_at = now()
    from (
      select
        count(*)::integer as quizzes_taken,
        coalesce(round(avg(qa.score))::integer, 0) as avg_score,
        coalesce(max(qa.score)::integer, 0) as highest_score,
        coalesce(sum(qa.points_earned)::bigint, 0) as total_points
      from public.quiz_attempts qa
      where qa.user_id = v_user_id
    ) agg
    where ls.user_id = v_user_id;
  end loop;

  return null;
end;
$$;

revoke all on function public.sync_leaderboard_on_attempt_change()
  from public, anon, authenticated;

drop trigger if exists trg_quiz_attempts_sync_leaderboard on public.quiz_attempts;
create trigger trg_quiz_attempts_sync_leaderboard
  after insert or update or delete on public.quiz_attempts
  for each row
  execute function public.sync_leaderboard_on_attempt_change();

-- ============================================================================
-- 3. ROW LEVEL SECURITY (RLS) & LEAST-PRIVILEGE GRANTS
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.user_mistakes enable row level security;
alter table public.leaderboard_stats enable row level security;

-- Revoke all default table-level privileges (including TRUNCATE, REFERENCES,
-- TRIGGER) from PUBLIC, anon, and authenticated before granting minimums.
-- service_role permissions are intentionally left untouched.
revoke all on public.profiles from public, anon, authenticated;
revoke all on public.quiz_attempts from public, anon, authenticated;
revoke all on public.user_mistakes from public, anon, authenticated;
revoke all on public.leaderboard_stats from public, anon, authenticated;

-- 3.1 Profiles: users can read, insert, and update only their own profile
grant select, insert, update on public.profiles to authenticated;
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 3.2 Quiz Attempts: users can read and insert only their own attempts
-- Client-side grading submits verified structure; trigger calculates score & points.
grant select, insert on public.quiz_attempts to authenticated;

drop policy if exists "Users can view own quiz attempts" on public.quiz_attempts;
create policy "Users can view own quiz attempts"
  on public.quiz_attempts
  for select
  to authenticated
  using (auth.uid() = user_id);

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

-- 3.3 User Mistakes: full CRUD restricted to own records
grant select, insert, update, delete on public.user_mistakes to authenticated;
drop policy if exists "Users can view own mistakes" on public.user_mistakes;
create policy "Users can view own mistakes"
  on public.user_mistakes
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own mistakes" on public.user_mistakes;
create policy "Users can insert own mistakes"
  on public.user_mistakes
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own mistakes" on public.user_mistakes;
create policy "Users can update own mistakes"
  on public.user_mistakes
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own mistakes" on public.user_mistakes;
create policy "Users can delete own mistakes"
  on public.user_mistakes
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 3.4 Leaderboard Stats: read-only for authenticated users; no client writes
grant select on public.leaderboard_stats to authenticated;

drop policy if exists "Authenticated users can view leaderboard" on public.leaderboard_stats;
create policy "Authenticated users can view leaderboard"
  on public.leaderboard_stats
  for select
  to authenticated
  using (true);

-- ============================================================================
-- 4. LEADERBOARD INITIALIZATION / SAFE BACKFILL
-- ============================================================================
-- Ensures any pre-existing profiles and quiz_attempts are reflected in
-- leaderboard_stats without creating duplicate rows or overwriting unchanged rows.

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

-- ============================================================================
-- 5. SUPABASE REALTIME
-- ============================================================================

do $$
begin
  if exists (
    select 1
    from pg_publication
    where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'leaderboard_stats'
  ) then
    alter publication supabase_realtime add table public.leaderboard_stats;
  end if;
end;
$$;

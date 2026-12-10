-- ============================================================
-- Migration: the `capstone` activity type + per-cohort XP switch
-- Run ONCE in the Supabase SQL editor, top to bottom.
--
-- What it does:
--   1. Adds cohorts.xp_enabled (default true, so every existing cohort keeps
--      XP exactly as it is), then turns it OFF for 5-day-cohort only.
--   2. Adds three nullable columns to achievements: group_code, group_title
--      and ai_mode. Existing rows are untouched; ai_use stays as it is for the
--      cohorts that use it.
--   3. Widens the activity_type check constraint to allow 'capstone'.
--
-- Nothing here changes behaviour for any other cohort.
-- ============================================================


-- ────────────────────────────────────────────────────────────
-- STEP 0 (optional, read-only): see the current activity_type
-- check constraint before we replace it.
--
-- Step 3 looks this up and drops it by its real name automatically, so you
-- don't have to do anything with the result — run it only if you want to see
-- what's there first.
-- ────────────────────────────────────────────────────────────

-- select con.conname, pg_get_constraintdef(con.oid) as definition
-- from pg_constraint con
-- join pg_class rel on rel.oid = con.conrelid
-- join pg_namespace nsp on nsp.oid = rel.relnamespace
-- where nsp.nspname = 'public'
--   and rel.relname = 'achievements'
--   and con.contype = 'c'
--   and pg_get_constraintdef(con.oid) ilike '%activity_type%';


-- ────────────────────────────────────────────────────────────
-- STEP 1: per-cohort XP switch
-- ────────────────────────────────────────────────────────────

alter table public.cohorts
  add column if not exists xp_enabled boolean not null default true;

comment on column public.cohorts.xp_enabled is
  'When false, this cohort runs with no XP and no leaderboard. Default true: every existing cohort is unaffected.';


-- ⚠️  STEP 1b — THE ONLY ROW THIS MIGRATION CHANGES.
-- Turns XP off for 5-day-cohort and nothing else. Scoped by id, not by name,
-- so a renamed cohort can't widen the blast radius.
update public.cohorts
   set xp_enabled = false
 where id = 'f48d7560-4ba4-4290-82a4-bf40a7083030';   -- 5-day-cohort (join code SPARK-936)


-- STEP 1c — recorded for reproducibility only.
-- This was already applied on 2026-12-09 via a one-off guarded script:
-- 5-day-cohort was created before the course-type picker existed, so it
-- defaulted to 'classic'. It was empty (0 students / teams / achievements) at
-- the time of the change. Re-running this is a no-op.
update public.cohorts
   set course_type = 'build_with_ai'
 where id = 'f48d7560-4ba4-4290-82a4-bf40a7083030';


-- ────────────────────────────────────────────────────────────
-- STEP 2: activity grouping + AI participation mode
--
-- group_code / group_title replace block_number as the dashboard's grouping
-- for cohorts that use them (e.g. P1 "Define the problem"). Achievements
-- without a group_code keep falling back to block_number, so every other
-- cohort renders exactly as before.
-- ────────────────────────────────────────────────────────────

alter table public.achievements
  add column if not exists group_code  text,
  add column if not exists group_title text,
  add column if not exists ai_mode     text;

comment on column public.achievements.group_code is
  'Short code of the activity group this card belongs to, e.g. "P1". Null for cohorts that group by block_number.';
comment on column public.achievements.group_title is
  'Human-readable group name, e.g. "Define the problem".';
comment on column public.achievements.ai_mode is
  'How the student is expected to work with AI on this card. Distinct from ai_use, which the older Build with AI sessions use.';

-- ai_mode is nullable, so this check passes for every existing row
-- (a NULL check expression is not a violation in Postgres).
do $$
begin
  if not exists (
    select 1
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'achievements'
      and con.conname = 'achievements_ai_mode_check'
  ) then
    alter table public.achievements
      add constraint achievements_ai_mode_check
      check (ai_mode in (
        'human_only',
        'ai_consultation',
        'human_ai_collaboration',
        'human_directed_ai_execution'
      ));
  end if;
end $$;


-- ────────────────────────────────────────────────────────────
-- STEP 3: allow 'capstone' as an activity_type
--
-- The original constraint was created inline in
-- scripts/migration-activity-metadata.sql, so Postgres auto-named it. Rather
-- than assuming that name, this looks it up in pg_constraint and drops
-- whatever is actually there, printing the name as it goes.
--
-- ADDING A NEW ACTIVITY TYPE LATER (e.g. 'quiz'): write a new migration that
-- repeats this same drop-and-recreate with the extra value appended to the
-- list below. Don't edit this file after it has been applied.
-- ────────────────────────────────────────────────────────────

do $$
declare
  c record;
  found_any boolean := false;
begin
  for c in
    select con.conname, pg_get_constraintdef(con.oid) as def
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'achievements'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%activity_type%'
  loop
    found_any := true;
    raise notice 'Dropping activity_type check constraint "%" (was: %)', c.conname, c.def;
    execute format('alter table public.achievements drop constraint %I', c.conname);
  end loop;

  if not found_any then
    raise notice 'No existing activity_type check constraint found — nothing to drop.';
  end if;
end $$;

alter table public.achievements
  add constraint achievements_activity_type_check
  check (activity_type in (
    -- the six original Build with AI types
    'build_log',
    'quick_check',
    'catch',
    'milestone',
    'checkpoint',
    'reflect',
    -- new: the 5-day bootcamp's project cards
    'capstone'
  ));


-- ────────────────────────────────────────────────────────────
-- STEP 4 (verification, read-only): run this last and eyeball the output.
-- ────────────────────────────────────────────────────────────

-- select name, join_code, course_type, xp_enabled from public.cohorts order by created_at;
-- select pg_get_constraintdef(oid) from pg_constraint where conname = 'achievements_activity_type_check';
-- select pg_get_constraintdef(oid) from pg_constraint where conname = 'achievements_ai_mode_check';

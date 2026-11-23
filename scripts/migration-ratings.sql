-- ============================================================
-- Migration: ratings (Build with AI support, Phase 6)
-- Run ONCE in the Supabase SQL editor, top to bottom.
--
-- What it does:
--   * Adds `ratings` — one row per instructor rating, either against a
--     specific submission's part (source = 'submission') or a live
--     observation with no submission at all (source = 'observation').
--   * A submission part has at most one CURRENT rating: unique on
--     (submission_id, part) where submission_id is not null. The ratings
--     route upserts on that constraint — a later rating replaces the
--     earlier one rather than stacking duplicates.
--   * RLS enabled to match every other table (service-role key is the
--     real boundary; no custom policies needed).
-- ============================================================

create table ratings (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid references cohorts(id) not null,
  student_id uuid references students(id) not null,
  submission_id uuid references submissions(id),
  achievement_id uuid references achievements(id),
  part text,
  criterion int check (criterion between 1 and 5),
  level text not null check (level in ('not_yet', 'guided', 'independent', 'adaptive')),
  help_given text check (help_given in ('none', 'question', 'hint', 'showed_how', 'did_it')),
  example text,
  next_day_flag text check (next_day_flag in ('needs_support', 'ready', 'ready_for_stretch')),
  observer text,
  source text not null check (source in ('submission', 'observation')),
  created_at timestamptz default now()
);

-- A plain (non-partial) unique constraint — Postgres treats every NULL as
-- distinct, so observation rows (submission_id null) never collide with each
-- other here regardless. A partial index (`where submission_id is not null`)
-- was tried first but Postgres can't use it as an ON CONFLICT target via
-- Supabase's upsert, which doesn't carry the partial predicate through.
alter table ratings
  add constraint ratings_submission_part_key unique (submission_id, part);

alter table ratings enable row level security;

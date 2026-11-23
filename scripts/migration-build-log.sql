-- ============================================================
-- Migration: build_log_befores (Build with AI support, Phase 4)
-- Run ONCE in the Supabase SQL editor, top to bottom.
--
-- What it does:
--   * Adds build_log_befores: one row per (student, achievement), holding
--     the student's "Before" answer for a build_log activity. A Before is
--     write-once — the whole point of the Build Log habit is that the
--     student commits to a plan before touching anything, and that
--     commitment can never be edited after the fact.
--   * A BEFORE UPDATE trigger rejects any update attempt at the database
--     level, as a hard backstop below the API route's own enforcement.
-- ============================================================

create table build_log_befores (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references students(id) not null,
  achievement_id uuid references achievements(id) not null,
  before jsonb not null,
  saved_at timestamptz default now(),
  unique (student_id, achievement_id)
);

create or replace function reject_build_log_before_update()
returns trigger as $$
begin
  raise exception 'A Build Log Before can never be edited once saved.';
end;
$$ language plpgsql;

create trigger prevent_build_log_before_update
  before update on build_log_befores
  for each row execute function reject_build_log_before_update();

-- RLS enabled to match every other table (defense-in-depth — the service-role
-- key, which bypasses RLS, is what every real read/write actually goes
-- through; no custom policies needed).
alter table build_log_befores enable row level security;

-- ============================================================
-- Migration: individual-student XP (Build with AI support, Phase 2)
-- Run ONCE in the Supabase SQL editor, top to bottom.
--
-- What it does:
--   * Relaxes submissions.team_id to nullable — build_with_ai submissions
--     have no team at all. Classic submissions always have a team_id and
--     keep working exactly as before.
--   * Adds submissions.rating_xp — instructor-set XP from a rating (e.g. a
--     Build Log's Explain section), on top of xp_awarded. Defaults to 0, so
--     every existing/classic submission's XP is unchanged.
--   * Relaxes manual_xp_grants.team_id to nullable and adds a nullable
--     student_id, with a check that exactly one of the two is set — a grant
--     always targets either a team (classic) or a student (build_with_ai),
--     never both, never neither.
-- ============================================================

alter table submissions
  alter column team_id drop not null;

alter table submissions
  add column rating_xp int not null default 0;

alter table manual_xp_grants
  alter column team_id drop not null;

alter table manual_xp_grants
  add column student_id uuid references students(id);

alter table manual_xp_grants
  add constraint manual_xp_grants_team_or_student check (
    (team_id is not null and student_id is null) or
    (team_id is null and student_id is not null)
  );

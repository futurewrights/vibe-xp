-- ============================================================
-- Migration: course_type on cohorts (Build with AI support, Phase 1)
-- Run ONCE in the Supabase SQL editor, top to bottom.
--
-- What it does:
--   * Adds `cohorts.course_type`, defaulting every existing cohort to
--     'classic' so nothing about the current course changes.
--   * The new 'build_with_ai' course type is additive — classic behavior
--     is untouched by this migration.
-- ============================================================

alter table cohorts
  add column course_type text not null default 'classic'
  check (course_type in ('classic', 'build_with_ai'));

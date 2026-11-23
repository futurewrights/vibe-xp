-- ============================================================
-- Migration: activity metadata on achievements (Build with AI support, Phase 3)
-- Run ONCE in the Supabase SQL editor, top to bottom.
--
-- What it does:
--   * Adds nullable activity_code, activity_type, ai_use, lo_tags,
--     criteria_tags columns to achievements. All nullable/no default —
--     classic achievements never set these, so they stay exactly as they
--     are (null in these new columns, unaffected everywhere else).
--   * activity_code is unique per cohort where set (two achievements in
--     the same cohort can't share a code; different cohorts can reuse one).
-- ============================================================

alter table achievements
  add column activity_code text,
  add column activity_type text check (
    activity_type in ('build_log', 'quick_check', 'catch', 'milestone', 'checkpoint', 'reflect')
  ),
  add column ai_use text check (ai_use in ('no_ai', 'ai_helps')),
  add column lo_tags text[],
  add column criteria_tags int[];

create unique index achievements_cohort_activity_code_key
  on achievements (cohort_id, activity_code)
  where activity_code is not null;

# vibe-xp — Agent Reference

**vibe-xp** is a gamification web app for a 10-session "vibe coding" course aimed at teenagers (ages 13–17) with no prior coding background. Students earn XP and achievements for completing in-class activities; a live leaderboard displays team standings on a projector. The app is also a teaching artifact — by Session 6–7, students are learning to build apps like this one, so the codebase should be readable and conventional over clever.

## Tech stack

- **Framework:** Next.js 14+ App Router, TypeScript, Tailwind CSS
- **Database / storage / auth:** Supabase (one project for all three)
- **Hosting:** Vercel
- **Package manager:** npm

## Key constraints

- **Team/member limits are per-cohort, not fixed.** Each cohort has its own configurable `max_teams`/`max_team_members` (defaults 5/3), set by the instructor in the dashboard's Teams tab. All scoring is at the team level — but scoring is per-member (each student's own `xp_awarded` sums into the team total), not per-submission-per-team. `student_id` is not just audit-only — it's part of the submissions unique key `(student_id, achievement_id)`.
- **Multi-cohort.** Everything (students, teams, achievements, sessions, messages) is scoped to a cohort. `test-cohort` is the template — `scripts/seed.ts` only ever touches it.
- **Per-student auth, team-level XP.** Students sign in with email + password via Supabase Auth; XP belongs to their team.
- **Achievements are mostly data.** The catalog lives in the `achievements` table (per-cohort), seeded for `test-cohort` from `scripts/seed.ts`. But achievements are also editable live from the instructor dashboard's Achievements tab, including a quiz-question editor for `proof_type: "quiz"` achievements.
- **RLS is enabled** on every table, with no custom policies — it's a defense-in-depth safety net, not the primary boundary. The service-role key (server-only, bypasses RLS) is still what every real read/write actually goes through.
- **Screenshots go to Supabase Storage** in a public bucket called `screenshots` — no Vercel Blob anywhere in this project.
- **Two separate messaging systems**: team peer chat (`team_messages`, always two-way) and instructor↔student messaging (`instructor_messages`, two-way, cohort-scoped, replaced the old one-way global `instructor_broadcasts`). Don't confuse them.
- **`capstone` activities are pure data.** The 5-day bootcamp (`5-day-cohort`, join code `SPARK-936`) builds every activity from a `capstone` card whose `proof_config` declares the fields the student fills in — a new card is a new row, never a new component. `lib/capstone.ts` is the one place `FileKind` maps to MIME types, shared by the form, the upload route's server check and the validator. **The `screenshots` bucket has its own MIME allow-list** — widening a field's `accept` without widening the bucket fails at upload.
- **Some cohorts have no XP.** `cohorts.xp_enabled` defaults to `true`; when `false` there's no XP and no leaderboard anywhere, and both the submit and approve routes force `xp_awarded` to 0. Only `5-day-cohort` has it off.
- **Two course types, one codebase.** `cohorts.course_type` is `classic` or `build_with_ai`. `build_with_ai` has no teams at all — individual students, individual XP (`lib/student-xp.ts`, no multiplier, no speed-rank bonus), two extra proof types (`build_log`, `checkpoint`), a `ratings` table, and three instructor tabs (Review/Observe/Students) in place of Submissions/Teams. `lib/course-type.ts`'s `isBuildWithAI(cohort)` is the one place to write this check. Classic behavior is completely unaffected — see `CLAUDE.md`'s "Build with AI" section for the full architecture.

## Conventions

- **Server-only Supabase client:** `lib/supabase-server.ts` uses the service-role key and must never be imported into a `'use client'` file or any file that ends up in the browser bundle.
- **Single submission endpoint:** all achievement submissions go through `app/api/submit/route.ts`. Do not create alternate XP-awarding paths.
- **Validators are pure functions:** `lib/validators.ts` functions take inputs and return `{ valid, reason? }`. They do not touch the database and have no side effects.
- **Total XP is always computed, never stored.** There is no `teams.total_xp` column. XP is computed by summing `submissions.xp_awarded` (status `auto_approved` or `approved`) plus `manual_xp_grants.xp` on every request.

## Don't touch

- `.env.local` — never commit, never log, never embed in client code
- `.env*` files generally
- `node_modules/`
- Database migrations once applied to production — write a new migration instead
- Submitted screenshots in the `screenshots` bucket — read-only from the app's perspective
- A cohort with real students/teams — archive it, don't hard-delete (hard-delete only works on empty cohorts anyway)
- A saved Build Log Before (`build_log_befores`) — write-once by design, enforced by a DB trigger, not just app logic
- `test-cohort` / `bwai-template` — the two seed targets (classic / build_with_ai). Never seed into a real cohort directly.

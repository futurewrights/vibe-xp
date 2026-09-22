# vibe-xp — Agent Reference

**vibe-xp** is a gamification web app for a 10-session "vibe coding" course aimed at teenagers (ages 13–17) with no prior coding background. Students earn XP and achievements for completing in-class activities; a live leaderboard displays team standings on a projector. The app is also a teaching artifact — by Session 6–7, students are learning to build apps like this one, so the codebase should be readable and conventional over clever.

## Tech stack

- **Framework:** Next.js 14+ App Router, TypeScript, Tailwind CSS
- **Database / storage / auth:** Supabase (one project for all three)
- **Hosting:** Vercel
- **Package manager:** npm

## Key constraints

- **Team/member limits are per-cohort, not fixed.** Each cohort has its own configurable `max_teams`/`max_team_members` (defaults 5/3), set by the instructor in the dashboard. All scoring is at the team level — but scoring is per-member (each student's own `xp_awarded` sums into the team total), not per-submission-per-team. `student_id` is not just audit-only — it's part of the submissions unique key `(student_id, achievement_id)`.
- **Multi-cohort.** Everything (students, teams, achievements, sessions, messages) is scoped to a cohort. `test-cohort` is the template — `scripts/seed.ts` only ever touches it.
- **Per-student auth, team-level XP.** Students sign in with email + password via Supabase Auth; XP belongs to their team.
- **Achievements are mostly data.** The catalog lives in the `achievements` table, seeded (for `test-cohort`) from `scripts/seed.ts`. But they're also editable live from the instructor dashboard's Achievements tab, including a quiz-question editor for `proof_type: "quiz"` achievements.
- **RLS is enabled** on every table, with no custom policies — it's a defense-in-depth safety net, not the primary boundary. The service-role key (server-only, bypasses RLS) is still what every real read/write actually goes through.
- **Screenshots go to Supabase Storage** in a public bucket called `screenshots` — no Vercel Blob anywhere in this project.
- **Two separate messaging systems**: team peer chat (`team_messages`, always two-way) and instructor↔student messaging (`instructor_messages`, two-way, cohort-scoped, replaced the old one-way global `instructor_broadcasts`). Don't confuse them.

## Conventions

- **Server-only Supabase client:** `lib/supabase-server.ts` uses the service-role key and must never be imported into a `'use client'` file or any file that ends up in the browser bundle.
- **Single submission endpoint:** all achievement submissions go through `app/api/submit/route.ts`. Do not create alternate XP-awarding paths.
- **Validators are pure functions:** `lib/validators.ts` functions take inputs and return `{ valid, reason? }`. They do not touch the database (except `validateCodeEntry`, which needs a team lookup) and have no side effects.
- **Total XP is always computed, never stored.** There is no `teams.total_xp` column. XP is computed by summing `submissions.xp_awarded` (status `auto_approved` or `approved`) plus `manual_xp_grants.xp` on every request.

## Don't touch

- `.env.local` — never commit, never log, never embed in client code
- `.env*` files generally
- `node_modules/`
- Database migrations once applied to production — write a new migration instead
- Submitted screenshots in the `screenshots` bucket — read-only from the app's perspective
- A cohort with real students/teams — archive it, don't hard-delete (hard-delete only works on empty cohorts anyway)

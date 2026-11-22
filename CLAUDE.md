# CLAUDE.md

This file is the standing brief for Claude Code working on this project. Read it at the start of every session, before `ROADMAP.md`.

---

## What this project is

**vibe-xp** is a gamification web app for a 10-session "vibe coding" course aimed at teenagers (ages 13–17) with no prior coding background. The course teaches students to build web projects by prompting AI tools in plain language. This app runs in parallel with the course: students earn XP and achievements for completing in-class activities, and a live leaderboard displays team standings on a projector throughout each session.

The app itself is also a teaching artifact. By Session 6–7, students are learning to build multi-component web apps with agentic tools. This app — which they've been using since Session 1 — is a working example of exactly what they're learning to build. Keep this in mind when making design choices: the codebase should be readable enough that a curious student could open it later and recognize the patterns.

## Who's building it

Artin is building this before the course starts. He is not a full-time backend engineer. Code should be clear and conventional over clever. Comments explain the "why" only when the "what" isn't obvious from the code.

## The user model

There are three kinds of users:

- **Students** — teens, 13–17, have their own login (email + password via Supabase Auth). They sign up individually with a cohort's join code, then form or join a team.
- **Teams** — per-cohort, with configurable limits (`cohorts.max_teams` / `cohorts.max_team_members`, defaults 5/3, editable by the instructor in the Teams tab). **The leaderboard and levels are team-level** — there are no individual standings. But **scoring is per-member: each student submits their own proof for an achievement, and every member's `xp_awarded` sums into the team total.** The submissions unique key is **`(student_id, achievement_id)`** (NOT `team_id` — the committed `schema.sql` once said otherwise and was wrong), so all three teammates completing the same achievement piles up more XP for the team. That is by design — the achievement page even shows "X / N teammates done". `applyTeamMultiplier` (×`max_team_members/memberCount`) keeps smaller teams fair. `student_id` also powers the `builders-apprentice` secret achievement. **Do not assume one submission per team.**
- **Instructors** — access a separate dashboard behind a single shared passcode (`INSTRUCTOR_PASSCODE` env var). No per-instructor auth in v1.

## Cohorts — the multi-tenant boundary

Everything (students, teams, achievements, sessions, messages) is scoped to a **cohort** (`cohorts` table: `id`, `name`, `join_code`, `active_session_id`, `chat_enabled`, `is_archived`, `max_teams`, `max_team_members`, `created_at`). `active_session_id` is a loose int match against `sessions.session_number` — it is **not** a foreign key to `sessions.id` (that FK was deliberately dropped; see `migration-per-cohort-sessions.sql`).

- **`test-cohort`** (join code `TEST-COHORT`) is the template cohort. `scripts/seed.ts` only ever targets it — never run it against a real cohort.
- **Achievements and sessions are per-cohort rows**, not shared/global data. Each cohort's achievement catalog is a fully independent copy (`achievements.cohort_id`, unique `(cohort_id, slug)`; `sessions.cohort_id`, unique `(cohort_id, session_number)`). `is_unlocked` lives directly on the achievement row (per-cohort unlock state).
- **Getting content into a real cohort** happens through `lib/cohort.ts`'s two functions — `copyCohortContent(source, target)` (wipes and replaces the target's sessions/achievements/submissions with a full copy of the source's) and `copySessionAchievements(source, sourceSessionNumber, target, targetSessionNumber)` (copies just one session into an existing target session). Both are only reachable through the instructor dashboard's cohort/session UI — nothing re-runs `seed.ts` against a real cohort.
- The instructor's browser remembers which cohort it's managing via an `instructor_cohort` cookie (`lib/cohort.ts`'s `getInstructorCohort()`) — there is deliberately no single global "active cohort," since multiple instructor browsers could be running different classrooms concurrently off one shared passcode.
- **Never touch `Cohort - 1` (or any cohort with real students/teams) without explicit, narrowly-scoped confirmation.** Archive, don't hard-delete, a cohort with real data — hard-delete only works on empty cohorts anyway (the API rejects it otherwise).

## Messaging — two systems, don't confuse them

- **`team_messages`** — peer chat within a team. Always two-way, gated by `cohorts.chat_enabled`.
- **`instructor_messages`** — instructor ↔ student, cohort-scoped. One table models three row kinds via `sender` + `student_id`: an instructor broadcast (`student_id` null), an instructor private DM (`student_id` set), or a student message to the instructor (`sender: 'student'`, `student_id` always the sender's own id — students never message each other here, that's what `team_messages` is for). `read_by_instructor` (default `true`, explicitly `false` on student-sent rows) powers the Messages tab's unread badges. This table replaced an older one-way, non-cohort-scoped `instructor_broadcasts` table that no longer exists.

## Quiz XP and the speed-rank bonus

- **Quiz scoring** (`lib/quiz-xp.ts`): each question has its own `xp`. `calcQuestionXP` gives 0 for a wrong or unanswered question, full XP if answered in ≤20s, decaying linearly to 1 XP by 60s. `calcTotalQuizXP` sums across all questions in the submission.
- **Cross-cohort speed-rank bonus** (`lib/rank-bonus.ts`'s `rerankAchievement`): the Nth student in the cohort to get a given achievement *confirmed* (auto-graded or instructor-approved) earns `max(0, X - rank)` bonus XP on top, where X is the cohort's student count. Recalculated on every confirm/reject/retract (rank reflects `submitted_at` order, not confirmation order). **Submissions with zero base XP are excluded from ranking entirely** — a quiz answered completely wrong gets no rank and no bonus, so being fast is worthless if the answer is wrong.
- Both of these apply automatically at submission/confirmation time (`app/api/submit/route.ts`, `app/api/instructor/approve/route.ts`). The seeded `xp` on an achievement is always the **base** value — never pre-multiply or pre-bonus it.

## The course context that shapes design decisions

- **Sessions are 3 hours each.** The app gets used for ~3 hours straight per session, then sits idle for a tomorrow. Optimize for in-session reliability, not 24/7 uptime.
- **~15 students max per cohort.** Scale concerns are negligible. Free tiers cover everything.
- **One projector shows the leaderboard during class.** Polling every 5–10 seconds is fine; websockets are overkill. (See "Polling intervals" below before touching any interval.)
- **Teens have phones, sometimes laptops, sometimes both.** All pages should be mobile-friendly. The instructor dashboard and leaderboard are desktop-only.
- **Activities are time-boxed.** Submission flow needs to be fast — under 30 seconds from "I did the thing" to "+5 XP on the board."

## Polling intervals — tuned down deliberately, don't casually speed up

A Vercel free-tier usage scare (Function Invocations and Fluid Active CPU both got hit in the same month) traced back to two things: continuous 3–5s polling across several components, and Next.js's default `<Link>` prefetching on a loop-rendered list of achievement cards (`prefetch={false}` is set deliberately on the dashboard's per-achievement links — this alone was the single largest line item in a week's usage). Current polling intervals were slowed down on purpose (e.g. `UnlockPoller`/`PendingPoller` at 10s, `BonusToaster` at 8s, team chat at 3–4s while open but a slower 20s rate while collapsed). If you need faster feedback somewhere, prefer a one-off refresh after a user action over lowering a poll interval, and check Vercel's Observability tab (per-route invocation breakdown) if usage climbs again.

## Tech stack (locked)

- **Framework:** Next.js 14+ App Router, TypeScript, Tailwind CSS
- **Database, storage, and auth:** Supabase (one project for all three)
- **Hosting:** Vercel
- **Package manager:** npm
- **Testing:** vitest (when validators get tests in Phase 8)

Do not introduce additional services, frameworks, or libraries without flagging it. Specifically:

- No state management library — React state and server components are enough
- No ORM — use the Supabase JS client directly
- No CSS framework other than Tailwind
- No UI component library in v1 — build what we need
- No analytics, no error tracking (Vercel's built-in logs are enough)

## Architectural conventions

### Supabase clients

There are three Supabase client patterns. Use the right one for the context.

- **`lib/supabase-server.ts`** — uses the service-role key. Server-only. Bypasses RLS. Use in API route handlers and server components when you need full database access.
- **`lib/supabase-browser.ts`** — uses the anon key. For client components that need to call Supabase Auth (login, signup, logout). Never use this for direct database reads or writes.
- **`lib/supabase-auth.ts`** — server-side session reading via `@supabase/ssr`. Used in middleware and route guards.

RLS is enabled on every table, but with no custom policies — it's a defense-in-depth safety net, not the primary security boundary. The service-role key (server-only, bypasses RLS) is still what every real read/write actually goes through.

**Rule:** the service-role key must never appear in a client component or in the browser bundle. If you find yourself importing `supabase-server` into a `'use client'` file, stop — you're about to leak production credentials.

### Data access pattern

- All database writes go through API routes under `app/api/`.
- The browser never writes to the database directly. Even reads should go through API routes in v1 (this keeps RLS off without exposing data).
- The single chokepoint for awarding XP is `app/api/submit/route.ts`. Do not create alternate XP-awarding paths.

### Validators are pure functions

Validators in `lib/validators.ts` take inputs and return `{ valid, reason? }`. They do not touch the database, call APIs, or have side effects (`runValidator` in `lib/dispatch-validator.ts` is handed a `teamId` for future use, but no current validator uses it). This makes them trivial to test.

If you find yourself wanting to mix validation and database writes, separate them: validate first, then write.

### Total XP is always computed, never stored

There is no `teams.total_xp` column. Total XP is computed on every request by summing `submissions.xp_awarded` (where status is `auto_approved` or `approved`) plus `manual_xp_grants.xp`. This prevents an entire class of desync bugs. Postgres handles 5 teams × ~50 submissions trivially.

If you ever feel tempted to cache total XP — don't. Just don't.

### Achievements are data, not code

The achievement catalog lives in the `achievements` table (per-cohort — see "Cohorts" above), seeded for `test-cohort` from `scripts/seed.ts`. New achievements never require schema changes or React component changes — only a new row and (occasionally) a new validator + form component. They're also editable live from the instructor dashboard's Achievements tab, including a quiz-question editor for `proof_type: "quiz"` achievements (editing there recomputes the achievement's `xp` as the sum of its questions' XP).

When adding achievements for Sessions 2–10, the workflow is:
1. Add the row in `scripts/seed.ts`
2. If it uses an existing `proof_type`, you're done — re-run the seed
3. If it needs a new `proof_type`, add the validator, the form component, and register both in their respective dispatch switches

### Syncing achievements to the final slide decks

When reconciling a session's achievements against its finalized slide deck: unzip the `.pptx` and regex `<a:t>(.*?)</a:t>` out of `ppt/slides/slideN.xml` in order. The deck is ground truth; compare by content family, not literal session number (the curriculum has been reordered more than once). Present every inconsistency as a one-at-a-time decision with a recommended default — never batch multiple open questions or guess silently on anything that changes scoring. Achievement descriptions are always paraphrases, never verbatim slide text. Use the `scripts/patch-sN-slide-sync.ts` pattern (`TO_DELETE` / `UPDATES` / `NEW_ACHIEVEMENTS` / `FINAL_ORDER`), update `scripts/seed.ts` to match, test only against `test-cohort`, and verify via `npx tsc --noEmit`, `npx next build`, and a re-run of `scripts/seed.ts` (expect 0 `sort_order` backfills once it matches the live DB).

### File layout

Actual current tree (abridged — `schema.sql` is the original baseline and is stale; the real current schema is `schema.sql` + every `scripts/migration-*.sql` applied in order):

```
vibe-xp/
├── app/
│   ├── (auth)/              # Signup, login, logout routes
│   ├── dashboard/           # Team home (logged-in students) + achievement/[slug] + submissions
│   ├── team-setup/          # Create or join team
│   ├── leaderboard/         # Public projector view (+ /leaderboard/[code])
│   ├── instructor/          # Passcode-gated instructor dashboard
│   └── api/                 # All write endpoints + leaderboard read, incl. api/instructor/*
│       (cohort, teams, achievements, sessions, messages, approve, unlock, grant-xp, settings)
├── components/
│   ├── proof-forms/         # One component per proof_type
│   └── instructor/          # InstructorDashboard.tsx, CohortManager.tsx, MessagesTab.tsx
├── lib/
│   ├── supabase-server.ts
│   ├── supabase-browser.ts
│   ├── supabase-auth.ts
│   ├── validators.ts        # Pure validation functions
│   ├── dispatch-validator.ts
│   ├── cohort.ts            # Cohort context + copyCohortContent / copySessionAchievements
│   ├── team-xp.ts           # Team XP computation + applyTeamMultiplier
│   ├── quiz-xp.ts           # Per-question quiz XP with time decay
│   ├── rank-bonus.ts        # Cross-cohort speed-rank bonus
│   ├── levels.ts            # XP → level mapping
│   ├── team-codes.ts        # Shared join-code generator
│   ├── upload-constraints.ts
│   ├── require-auth.ts      # Student route guard
│   └── require-instructor.ts
├── scripts/
│   ├── seed.ts              # Populate test-cohort's achievements + sessions
│   ├── schema.sql           # Original baseline — stale, see migrations
│   └── migration-*.sql      # Every applied migration, in order — the real schema history
├── middleware.ts            # Auth session refresh
├── CLAUDE.md                # this file
├── AGENTS.md                # shorter quick-reference version of the same facts
└── ROADMAP.md               # ORIGINAL build plan — historical background, not a current task list
```

### Naming conventions

- Files: kebab-case (`team-setup`, `supabase-server.ts`)
- Components: PascalCase (`ScreenshotForm.tsx`)
- Functions: camelCase
- Database tables and columns: snake_case
- Achievement slugs: kebab-case (`letter-counter`, `cursor-ready`). **Gotcha:** slugs were historically prefixed with the achievement's *original* session number (e.g. `s6-ready-check`), and after the curriculum got reordered more than once, that prefix stopped matching the achievement's actual `session_number` column. Never infer where an achievement belongs from its slug — always check `session_number`.
- Environment variables: SCREAMING_SNAKE_CASE

### TypeScript

- Use strict mode (default in `create-next-app`)
- Define database row types in `lib/types.ts` matching the schema exactly
- Avoid `any`. If you must, comment why.
- Avoid `as` casts unless interfacing with an untyped library

## Don't touch list

- `.env.local` — never commit, never log, never embed in client code
- `.env*` files generally
- `node_modules/`
- Once a database migration is applied to production Supabase, do not edit it retroactively — write a new one
- Anyone's submitted screenshots in the `screenshots` bucket — read-only from the app's perspective
- A cohort with real students/teams — archive it, don't hard-delete (hard-delete only works on empty cohorts anyway)

## What v1 deliberately does not have

These were considered and intentionally left out. Do not add them without an explicit decision:

- Custom Row Level Security policies (RLS is enabled with no policies — defense-in-depth only; the service-role backend is still the real security boundary)
- Real-time websocket subscriptions (5–10 second polling is enough)
- Email confirmation on signup (would slow down Session 1 registration)
- Password reset flows (instructor manually resets via Supabase dashboard if needed)
- Per-student leaderboards (XP is team-only)
- Notifications of any kind
- Mobile app
- Internationalization
- Dark mode toggle (default to a dark-leaning palette since the projector view sits over class)

## Failure modes to watch for

- **Service-role key in the client bundle.** Check the Network tab and the `.next/static` chunks. The key string should never appear.
- **Race condition on team formation.** Two students trying to be the third member of the same team at the same moment. The trigger handles this — but the API route should surface the error clearly.
- **Duplicate submissions.** The unique constraint catches them, but the API should return a friendly "already done" response, not a 500.
- **Leaderboard caching.** Next.js loves to cache. The leaderboard route must opt out: `export const dynamic = 'force-dynamic'` and `export const revalidate = 0`.
- **Storage bucket permissions.** Public read enabled or screenshots break. Verify after every Supabase config change.
- **Session activation drift.** Only one session can be `is_active = true` at a time. The partial unique index enforces this. If you ever see two active sessions, the index is missing.

## How to handle ambiguity

When the roadmap or this file doesn't cover a decision:

1. **Default to the simpler option** between two viable approaches
2. **Default to consistency** with existing patterns in the codebase
3. **If still unclear, ask** — don't guess on architecture decisions

## Instructor collaboration

Some steps require actions that only the instructor can take (e.g. creating a Supabase project, configuring Auth settings, copying API keys, setting up storage buckets). When a phase requires one of these:

- **Stop and ask.** Do not skip or guess. Prompt the instructor with exactly what they need to do, step by step.
- **Wait for confirmation** before continuing to the next step.
- **Be specific:** tell them where to click, what to paste, and what to copy back. Don't assume familiarity with the tool.

## Working rhythm

- **At session start:** read `CLAUDE.md`, then `ROADMAP.md`, then check which phase is current by looking at the most recent commits.
- **One phase at a time.** Do not start Phase N+1 until Phase N's milestone checklist is fully checked.
- **Commit at phase boundaries** with messages like `Phase 4 complete: auth working end-to-end`.
- **If a milestone check fails**, fix the underlying issue. Do not work around it. Do not skip the check.
- **Before destructive operations** (truncating tables, force-pushes, deleting files), pause and confirm.
- **Keep changes scoped.** A phase should not edit files outside its responsibilities. If Phase 7 work requires touching a Phase 4 file, ask first.

## Communication style

When reporting progress or asking questions:

- Lead with what's done, then what's blocked
- Be specific: "the screenshot upload endpoint returns 500 because the storage bucket is private" beats "uploads aren't working"
- Quote actual error messages, don't paraphrase them
- If you've tried something that didn't work, say what you tried — saves a round trip

## A note on tone

The instructors building this are teaching teens. The app's user-facing copy should match that audience: clear, casual, encouraging. Not formal, not corporate. Examples:

- ❌ "Submission successfully recorded. Points awarded."
- ✅ "Nice — +5 XP."

- ❌ "Authentication required. Please log in to continue."
- ✅ "Log in to see your team's progress."

- ❌ "An error occurred while processing your request."
- ✅ "Something broke. Try again, or grab an instructor."

Error messages should sound like a friend, not a server.

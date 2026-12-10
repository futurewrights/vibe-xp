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

## Build with AI — the second course type

`cohorts.course_type` is `'classic'` (default) or `'build_with_ai'`. **Classic cohorts behave exactly as described above — teams, team-level XP, the speed-rank bonus, everything.** `build_with_ai` is a second, individual-student course bolted on next to it; every shared file branches on course type rather than having two parallel implementations. `lib/course-type.ts`'s `isBuildWithAI(cohort)` is the one place that check should ever be written.

- **No teams at all.** A `build_with_ai` student's `team_id` stays `null` forever — signup skips `/team-setup` entirely (both the dashboard's and team-setup's own redirects check course type first). `submissions.team_id` and `manual_xp_grants.team_id` are both nullable for exactly this reason (classic rows always have one set; `build_with_ai` rows never do — the DB has a check constraint enforcing "exactly one of team_id/student_id" on `manual_xp_grants`). **No team peer chat either** (there's no team to chat with) — but student↔instructor messaging still works, via `components/InstructorChat.tsx` (a trimmed `TeamChat` with only the Instructor tab, same `/api/messages` endpoint underneath, which was always student/cohort-scoped, never team-scoped). This was missed in the initial build and only caught when the student actually asked where the messages button went — don't assume "no teams" implies "no messaging."
- **XP is per-student, not per-team.** `lib/student-xp.ts`'s `getStudentXP` is the `build_with_ai` equivalent of `getTeamXP` — it sums `xp_awarded + rating_xp` across confirmed submissions plus the student's own manual grants. **No team multiplier, no speed-rank bonus, ever** — `app/api/submit/route.ts` and `app/api/instructor/approve/route.ts` both skip `applyTeamMultiplier`/`rerankAchievement` whenever `isBuildWithAI(cohort)`. The leaderboard (`/api/leaderboard`) returns a `students: StudentRow[]` array instead of `teams` for these cohorts — `components/LeaderboardView.tsx` branches on `cohort.course_type` to render whichever is populated.
- **Quiz scoring is flat, not time-decayed.** `lib/quiz-xp.ts`'s `calcFlatQuestionXP`/`calcTotalFlatQuizXP` award a question's full XP for any correct answer regardless of elapsed time (still 0 if wrong/unanswered). `QuizForm`'s `flatScoring` prop controls which formula the results screen itself uses for its preview — **don't let this drift from what the server actually awards** (it did once, see the Phase 4 commit: the classic decaying formula was being used for the preview even on `build_with_ai` quizzes, which only showed up by actually taking a quiz with a deliberate delay and checking the DB, not from code review or `tsc`).
- **Two new proof types, both auto-graded (`status: auto_approved`), never `instructor_flag`:**
  - **`build_log`** (`components/proof-forms/BuildLogForm.tsx`, `lib/validators.ts`'s `validateBuildLog`): a two-phase Before/After habit. Before (`app/api/build-log/before/route.ts`, backed by the `build_log_befores` table) is **write-once** — enforced by *both* an API-level duplicate check *and* a `BEFORE UPDATE` trigger on the table itself that raises an exception unconditionally, so even a direct service-role-key write can't edit a saved Before. `app/api/submit/route.ts` fetches the saved Before and copies it into `proof_data.before` before validating, so the validator itself never touches the database and the final submission is self-contained. "Because" is required whenever After's result isn't a full match. An optional `explain` fill-in-the-blank section feeds the ratings system below.
  - **`checkpoint`** (`components/proof-forms/CheckpointForm.tsx`, `lib/validators.ts`'s `validateCheckpoint`, `lib/checkpoint-xp.ts`'s `calcCheckpointXP`): Show + Explain (one or more independently-scored questions) + Change, each contributing its own XP **only when that part is actually complete** — Explain gives partial credit per question, Show/Change are each a flat amount or nothing. `extra_changes` is explicitly unscored; `calcCheckpointXP` never reads it, by construction. Only Show is required to submit at all — a checkpoint can be (and often will be) submitted partially complete.
- **Ratings** (`ratings` table, `app/api/instructor/ratings/route.ts`): a rating targets either a specific submission's part (`source: 'submission'`, unique per `(submission_id, part)` — a later rating replaces the earlier one via upsert) or a live walking-the-room observation with no submission at all (`source: 'observation'`, every submission-related column null). **Only `build_log`'s `explain` part carries rating-dependent XP** — `lib/rating-xp.ts`'s `resolveRatingXP(proofType, part, level, proofConfig)` is the single pure function deciding this, reading `proof_config.explain.rating_xp` (a `{level: xp}` map); every other `(proof_type, part)` combination resolves to `0` unconditionally, so "checkpoint ratings don't change XP" can't silently break as new proof types get added — it's structural, not a convention someone has to remember. The route calls this, then writes the result straight to `submissions.rating_xp` (which `getStudentXP` already sums in).
  - **Gotcha already hit once:** `ratings`' `(submission_id, part)` uniqueness must be a **plain** unique constraint, not a partial index (`where submission_id is not null`) — Postgres can't use a partial index as a Supabase-upsert `ON CONFLICT` target, and every rating attempt failed with "no unique or exclusion constraint matching" until this was fixed. NULLs are already distinct in a plain unique constraint, so observation rows never needed the partial condition anyway.
- **`capstone` — the data-driven activity card** (`lib/capstone.ts`, `components/proof-forms/CapstoneForm.tsx`, `lib/validators.ts`'s `validateCapstone`). Used by the 5-day bootcamp, where every activity is one of these. The card's `proof_config` decides what the student hands in, so **a new card is a new row, never a new component**: `submission.fields` (and an optional `thinking` section, required for the student whenever it exists) list fields of kind `short_text` / `long_text` / `url` / `file` / `text_or_file` / `choice`, each with its own `accept` list of `FileKind`s. `lib/capstone.ts` is the single source of truth mapping `FileKind` → MIME types — the form's `accept` attribute, the upload route's server-side check and the validator all read it, so they can't drift apart. Nothing in the proof type assumes a particular course or set of stages, so another activity category can reuse it.
  - `activity_type` is the **category** people think in (`capstone`, and `quiz` later); `proof_type` is the **form + validator engine** behind it. A future quiz category would pair `activity_type: 'quiz'` with the existing `quiz` proof type.
  - `proof_data` is `{ values, files, hints_used, example_opened }`. `hints_used`/`example_opened` are evidence for later assessment and **never** block a submission. `submissions.screenshot_url` is set server-side to the first uploaded *image* so existing instructor thumbnails keep working.
  - `group_code`/`group_title` replace `block_number` as the dashboard's grouping wherever they're set; achievements without a `group_code` keep the old "Block N" grouping, so other cohorts are unchanged.
  - **Gotcha already hit once:** the `screenshots` bucket has its own `allowed_mime_types` allow-list, independent of anything in the app. Widening a field's `accept` without widening the bucket fails at upload time with "mime type ... is not supported". The bucket now allows PNG/JPEG/WebP/GIF/PDF/plain/markdown.
- **Per-cohort XP switch**: `cohorts.xp_enabled` (default `true`, so every pre-existing cohort is unaffected). When `false` there is no XP and no leaderboard: `/api/leaderboard` returns a friendly flagged response instead of standings, the dashboard hides the leaderboard button and `BonusToaster`, `/dashboard/submissions` and the instructor dashboard hide XP figures, and **both** `app/api/submit/route.ts` and `app/api/instructor/approve/route.ts` hard-force `xp_awarded` to 0 regardless of config or instructor override.
- **Instructor dashboard**: `build_with_ai` cohorts get three tabs classic cohorts don't (**Review**, **Observe**, **Students**) and lose two classic ones (**Submissions**, **Teams** — both are team-scoped queries that would just show nothing useful for an individual-student cohort). `components/instructor/InstructorDashboard.tsx` picks the tab list based on `cohort.course_type`; `app/instructor/page.tsx` fetches the `build_with_ai`-only data (`bwaiPendingApprovals`, `bwaiRatingQueue`, `bwaiStudentsEvidence`) by querying submissions through the cohort's own achievements rather than through teams, since there are none.
- **`bwai-template`** (join code `BWAI-TEMPLATE`, seeded by the idempotent `scripts/seed-bwai-template.ts`) is the `build_with_ai` equivalent of `test-cohort` — except it intentionally has **zero sessions and zero achievements**. `copyCohortContent`/`copySessionAchievements` both refuse to copy across course types (the cohort route checks before calling either).
- **`5-day-cohort`** (join code `SPARK-936`) is the 5-day bootcamp: `build_with_ai`, `xp_enabled = false`, every activity a `capstone` card. It is the **one approved exception** to "only ever seed the template cohort" — `scripts/seed-5day-cohort.ts` targets its id directly and refuses to run against anything else. Per-day content lives in `scripts/5day-content/day<N>.ts`, so a new day is a data module plus one line in the runner, with no code changes. `scripts/reset-5day-cohort.ts` wipes its content (dry run by default, `--confirm` to delete) while keeping the cohort, its students and their messages.

### Adding a Build with AI session

Each session comes from its own design doc, same spirit as the classic slide-deck-sync process but there's no deck to extract from — just build the row directly:

1. Create `scripts/seed-bwai-s<N>.ts`, idempotent, targeting **only** the cohort with join code `BWAI-TEMPLATE` (never a real `build_with_ai` cohort directly — same rule as classic's `seed.ts`).
2. Insert the session (`session_number`, `title`), then one achievement per activity with: `slug` (kebab-case, prefixed `d<N>-`), `activity_code` (`D<N>-01`, `D<N>-02`, …), `title`, `description` (a paraphrase of the activity brief, never verbatim), `session_number`, `block_number`, `sort_order`, `activity_type` (`build_log` / `quick_check` / `catch` / `milestone` / `checkpoint` / `reflect`), `ai_use` (`no_ai` / `ai_helps`), `xp`, `proof_type` + `proof_config` (map from `activity_type` — `quick_check` → `quiz`; `build_log`/`checkpoint` map directly; `catch`/`reflect` → bare `fields`, or `composite` (`require: ["fields","screenshot"]`) when a screenshot's also needed — **auto-approved**, the instructor spot-checks and can retract, it's not a pending gate; `milestone` → `instructor_flag` + `fields` — this one genuinely waits for approval), `lo_tags`, `criteria_tags`, `is_unlocked: false`.
3. Never touch classic seeds (`seed.ts`, `seed-s*.ts`) or any other cohort. An existing real `build_with_ai` cohort only gets the new session via the instructor dashboard's own "copy from template" action — never by re-running a seed script against it.
4. Verify: `npx tsc --noEmit`, `npx next build`, re-run the seed script (expect idempotency — a second run changes nothing), then report back a table of what was inserted.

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
- **Testing:** vitest — `__tests__/`, pure functions only (validators, XP math), no DB. `npm test` to run.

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

**`docs/adding-achievements.md` is the long-form reference** for turning a description or session outline into a working achievement: the `proof_type`/`proof_config` decision tree, XP mechanics, the slug-prefix gotcha, a worked example, and how content gets from `test-cohort` into a real cohort. This section is the summary.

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
│   ├── dashboard/           # Team home (classic) + achievement/[slug] + submissions
│   │                        # (renders BuildWithAIDashboard instead, for that course type)
│   ├── team-setup/          # Create or join team (classic only — redirects away otherwise)
│   ├── leaderboard/         # Public projector view (+ /leaderboard/[code])
│   ├── instructor/          # Passcode-gated instructor dashboard
│   └── api/                 # All write endpoints + leaderboard read, incl. api/instructor/*
│       (cohort, teams, achievements, sessions, messages, approve, unlock, grant-xp, settings,
│        ratings; build-log/before lives directly under api/, not api/instructor/)
├── components/
│   ├── proof-forms/         # One component per proof_type, incl. BuildLogForm, CheckpointForm
│   ├── instructor/          # InstructorDashboard.tsx, CohortManager.tsx, MessagesTab.tsx
│   ├── BuildWithAIDashboard.tsx  # Individual-student dashboard (no team)
│   └── InstructorChat.tsx        # Student↔instructor only (no team tab) — the build_with_ai equivalent of TeamChat's "Instructor" tab
├── lib/
│   ├── supabase-server.ts
│   ├── supabase-browser.ts
│   ├── supabase-auth.ts
│   ├── validators.ts        # Pure validation functions, incl. validateBuildLog/validateCheckpoint
│   ├── dispatch-validator.ts
│   ├── cohort.ts            # Cohort context + copyCohortContent / copySessionAchievements
│   ├── course-type.ts       # isBuildWithAI(cohort) — the one place this check should be written
│   ├── team-xp.ts           # Team XP computation + applyTeamMultiplier (classic)
│   ├── student-xp.ts        # Individual XP computation (build_with_ai)
│   ├── quiz-xp.ts           # Per-question quiz XP — time-decayed (classic) + flat (build_with_ai)
│   ├── checkpoint-xp.ts     # Per-part checkpoint XP (build_with_ai)
│   ├── rating-xp.ts         # resolveRatingXP — which (proof_type, part) carries rating XP
│   ├── rank-bonus.ts        # Cross-cohort speed-rank bonus (classic only)
│   ├── levels.ts            # XP → level mapping
│   ├── team-codes.ts        # Shared join-code generator
│   ├── upload-constraints.ts
│   ├── require-auth.ts      # Student route guard
│   └── require-instructor.ts
├── scripts/
│   ├── seed.ts              # Populate test-cohort's achievements + sessions (classic)
│   ├── seed-bwai-template.ts    # Create the empty bwai-template cohort (idempotent)
│   ├── seed-bwai-s<N>.ts        # One per Build with AI session, once sessions exist
│   ├── schema.sql           # Original baseline — stale, see migrations
│   └── migration-*.sql      # Every applied migration, in order — the real schema history
├── __tests__/               # vitest — pure functions only, no DB
├── vitest.config.ts         # Just the "@/" alias, to match tsconfig's path mapping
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
- Per-student leaderboards and individual XP for **classic** cohorts (XP is team-only there — `build_with_ai` cohorts are the deliberate exception, see "Build with AI" above)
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

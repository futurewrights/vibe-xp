# CLAUDE.md

This file is the standing brief for Claude Code working on this project. Read it at the start of every session, before `ROADMAP.md`.

---

## What this project is

**vibe-xp** is a gamification web app for a 10-session "vibe coding" course aimed at teenagers (ages 13–17) with no prior coding background. The course teaches students to build web projects by prompting AI tools in plain language. This app runs in parallel with the course: students earn XP and achievements for completing in-class activities, and a live leaderboard displays team standings on a projector throughout each session.

The app itself is also a teaching artifact. By Session 6–7, students are learning to build multi-component web apps with agentic tools. This app — which they've been using since Session 1 — is a working example of exactly what they're learning to build. Keep this in mind when making design choices: the codebase should be readable enough that a curious student could open it later and recognize the patterns.

## Who's building it

This project changed hands from its original builder (Artin) to a new owner. Whoever you're working with is not necessarily a full-time backend engineer. Code should be clear and conventional over clever. Comments explain the "why" only when the "what" isn't obvious from the code.

If you're picking this up fresh, also read **`ONBOARDING.md`** in the repo root — it has the handover history, the working style the project was built with, and a snapshot of what's done vs. still pending as of the handover.

## The user model

There are three kinds of users:

- **Students** — teens, 13–17, have their own login (email + password via Supabase Auth). They sign up individually, then form or join teams.
- **Teams** — scoring is **per-cohort configurable**: each cohort has its own `max_teams` and `max_team_members` (defaults 5 and 3), set by the instructor in the dashboard's Teams tab — there is no longer a single hardcoded "5 teams × 3 students" rule. **The leaderboard and levels are team-level** — there are no individual standings. But **scoring is per-member: each student submits their own proof for an achievement, and every member's `xp_awarded` sums into the team total.** The submissions unique key is **`(student_id, achievement_id)`** (NOT `team_id`), so all teammates completing the same achievement piles up more XP for the team. That is by design — the achievement page even shows "X / N teammates done". `applyTeamMultiplier` (×`max_team_members/memberCount`) keeps smaller teams fair. `student_id` also powers the `builders-apprentice` secret achievement. **Do not assume one submission per team.**
  - Instructors can also create and delete teams directly from the dashboard (`app/api/instructor/teams/create/route.ts`, and the `DELETE` handler on `app/api/instructor/teams/route.ts`) — not just students self-serving via `/team-setup`. Deleting a team detaches its members (accounts survive) and cleans up `team_members`/`submissions`/`manual_xp_grants` for that team, since those have required, non-cascading foreign keys.
- **Instructors** — access a separate dashboard behind a single shared passcode (`INSTRUCTOR_PASSCODE` env var). No per-instructor auth.

## Cohorts — the multi-tenant boundary

The app supports **multiple cohorts** (classes), each fully isolated: its own students, teams, achievements, sessions, and messages. An instructor's browser picks one cohort to manage via the `instructor_cohort` cookie (`lib/cohort.ts`'s `getInstructorCohort()`); every instructor route/page scopes to it. Students don't choose a cohort — theirs comes from `students.cohort_id`, set at signup via the cohort's `join_code`.

- **`test-cohort`** (join code `TEST-COHORT`) is the **template cohort**. `scripts/seed.ts` seeds *only* this cohort — it never touches any other cohort's data. When testing achievement/session changes, always test against `test-cohort`, verify, then decide separately whether/how to propagate to a real, in-use cohort.
- New cohorts can copy an existing cohort's sessions + achievements (`copyCohortContent` in `lib/cohort.ts`), or start with a single default session.
- Cohorts can be archived (hidden from the picker, data kept) or hard-deleted (only if empty — 0 students and 0 teams — since achievements/messages get cascade-cleaned but submissions tied to real students would otherwise be orphaned).
- `components/instructor/CohortManager.tsx` + `app/api/instructor/cohort/route.ts` handle create/switch/archive/delete/copy.
- Achievements and sessions are **per-cohort rows**, not global (`migration-per-cohort-achievements.sql`, `migration-per-cohort-sessions.sql`) — the same achievement slug can exist once per cohort, each independently editable/lockable.

## The course context that shapes design decisions

- **Sessions are 3 hours each.** The app gets used for ~3 hours straight per session, then sits idle until next time. Optimize for in-session reliability, not 24/7 uptime.
- **~15 students max per cohort.** Scale concerns are negligible.
- **One projector shows the leaderboard during class.** Polling is fine; websockets are overkill. See "Polling intervals" below — these were deliberately tuned down after a Vercel free-tier usage scare (Function Invocations + Fluid Active CPU both got hit), so don't casually speed them back up without checking usage impact.
- **Teens have phones, sometimes laptops, sometimes both.** All student-facing pages should be mobile-friendly. The instructor dashboard and leaderboard are desktop-only.
- **Activities are time-boxed.** Submission flow needs to be fast — under 30 seconds from "I did the thing" to "+N XP on the board."

## Tech stack (locked)

- **Framework:** Next.js (App Router), TypeScript, Tailwind CSS
- **Database, storage, and auth:** Supabase (one project for all three)
- **Hosting:** Vercel
- **Package manager:** npm
- **Testing:** vitest (`__tests__/`)

Do not introduce additional services, frameworks, or libraries without flagging it. Specifically:

- No state management library — React state and server components are enough
- No ORM — use the Supabase JS client directly
- No CSS framework other than Tailwind
- No UI component library — build what we need
- No analytics, no error tracking (Vercel's built-in logs are enough)
- No Vercel Blob storage — file uploads (chat attachments, achievement screenshots) all go through Supabase Storage's `screenshots` bucket

## Architectural conventions

### Supabase clients

There are three Supabase client patterns. Use the right one for the context.

- **`lib/supabase-server.ts`** — uses the service-role key. Server-only. Bypasses RLS. Use in API route handlers and server components when you need full database access. This is what nearly every route uses.
- **`lib/supabase-browser.ts`** — uses the anon key. For client components that need to call Supabase Auth directly (login, signup). **Never** use this for direct database reads or writes — verified (and RLS-enforced, see below) that it never touches a table anywhere in this codebase.
- **`lib/supabase-auth.ts`** — server-side session reading via `@supabase/ssr`, used in API routes to check "who is this" from the request's auth cookie. Also uses the anon key; also never queries tables directly — it's paired with a separate `supabase-server.ts` instance for the actual data access.

**Rule:** the service-role key must never appear in a client component or in the browser bundle. If you find yourself importing `supabase-server` into a `'use client'` file, stop — you're about to leak production credentials.

### Row Level Security is ON

RLS is enabled on every table, with **no custom policies defined** — meaning the anon/authenticated Postgres roles get default-deny on all tables. This is intentional defense-in-depth, not the primary security boundary: the service-role client (`lib/supabase-server.ts`) bypasses RLS entirely via `BYPASSRLS`, and since 100% of real table access goes through that client (never the anon-key browser client), RLS being on changes nothing about how the app behaves — it just means that if a future bug ever introduced a client-side `.from()` call, it would fail loudly (blocked by RLS) instead of silently leaking data. Don't add custom RLS policies without a clear reason; the app doesn't rely on them.

### Data access pattern

- All database writes go through API routes under `app/api/`.
- The browser never writes to the database directly. Even reads go through API routes (this keeps things centralized without needing granular RLS policies).
- The single chokepoint for awarding XP is `app/api/submit/route.ts`. Do not create alternate XP-awarding paths.

### Validators are pure functions

Validators in `lib/validators.ts` take inputs and return `{ valid, reason? }`. They do not touch the database (with one exception: `validateCodeEntry` needs to look up teams). They do not call APIs. They do not have side effects.

If you find yourself wanting to mix validation and database writes, separate them: validate first, then write.

### Total XP is always computed, never stored

There is no `teams.total_xp` column. Total XP is computed on every request by summing `submissions.xp_awarded` (where status is `auto_approved` or `approved`) plus `manual_xp_grants.xp`. This prevents an entire class of desync bugs.

If you ever feel tempted to cache total XP — don't. Just don't.

### Achievements are data, mostly

**See `docs/adding-achievements.md` for the full, detailed reference on how to turn a description/session outline/slide deck into a working achievement** — the `proof_type`/`proof_config` decision tree backed by real usage counts, XP mechanics, the slug-prefix gotcha, a worked example, and how content gets from `test-cohort` into a real cohort. This section is just the summary.

The achievement catalog lives in the `achievements` table, seeded (for `test-cohort`) from `scripts/seed.ts`. New achievements never require schema changes — only a new row and (occasionally) a new validator + form component.

**Achievements ARE now editable from the instructor dashboard's Achievements tab** — title, description, and block number for any achievement, plus a full quiz-question editor (add/edit/remove questions and options, mark the correct answer) for `proof_type: "quiz"` achievements specifically. Editing a quiz's questions re-sums the achievement's total XP from each question's XP automatically. This does NOT retroactively change anyone's already-earned XP — `xp_awarded` is computed and stored once at submission time, not recomputed later.

When adding achievements programmatically instead:
1. Add the row in `scripts/seed.ts` (or the relevant `scripts/seed-sN.ts` if the codebase still has per-session seed files by the time you read this — check which ones are actually current, some may be stale drafts predating the slide-sync consolidation described below)
2. If it uses an existing `proof_type`, you're done — re-run the seed against `test-cohort`
3. If it needs a new `proof_type`, add the validator, the form component, and register both in their respective dispatch switches

### Quiz XP and the speed-rank bonus

Two separate "reward speed" mechanisms exist, and they're easy to conflate:

- **Per-question quiz timing** (`lib/quiz-xp.ts`, `calcQuestionXP`): answered wrong or unanswered → 0 XP, regardless of time. Answered correctly in ≤20s → full question XP. 20–60s → linearly decaying down to 1. This is about not dawdling on a single question.
- **Cross-cohort submission-order bonus** (`lib/rank-bonus.ts`, `rerankAchievement`): the Nth student to get a given achievement **confirmed** (cohort-wide, not team-wide) earns `bonus = max(0, X - rank)` where `X` = total students in the cohort. This is flat, added on top of the team multiplier, and recalculated on every confirm/reject/retract so a later change doesn't leave stale bonuses lying around. **Submissions with zero base XP (e.g. a quiz answered entirely wrong) are excluded from ranking entirely** — no rank, no bonus — so a fast-but-wrong answer can never out-earn a slower-but-correct one.

### File layout (accurate as of the handover — verify before trusting blindly, especially `scripts/`)

```
vibe-xp/
├── app/
│   ├── (auth)/                  # Signup, login, logout routes
│   ├── dashboard/                # Team home + achievement detail + submissions history
│   ├── team-setup/               # Create or join team (student self-serve)
│   ├── leaderboard/[code]/       # Public projector view, per cohort join code
│   ├── instructor/                # Passcode-gated instructor dashboard + cohort picker
│   └── api/
│       ├── chat/                 # Team peer chat (team_messages table)
│       ├── messages/              # Student <-> instructor two-way messaging
│       ├── instructor/            # All instructor-only write endpoints
│       ├── submit/                # THE achievement-submission chokepoint
│       └── teams/                 # Student-facing team create/join/leave
├── components/
│   ├── proof-forms/               # One component per proof_type (student submission UI)
│   ├── instructor/                # InstructorDashboard, CohortManager, MessagesTab
│   ├── TeamChat.tsx                # Student-facing chat widget (team tab + instructor tab)
│   ├── EmojiPickerInput.tsx        # Shared emoji picker (team creation/edit forms)
│   └── *Poller.tsx / BonusToaster.tsx  # Client-side polling components — see "Polling intervals"
├── lib/
│   ├── supabase-server.ts / supabase-browser.ts / supabase-auth.ts
│   ├── cohort.ts                  # getInstructorCohort(), copyCohortContent()
│   ├── validators.ts / dispatch-validator.ts
│   ├── team-xp.ts                 # XP computation, applyTeamMultiplier
│   ├── rank-bonus.ts               # Speed-rank bonus (see above)
│   ├── quiz-xp.ts                  # Quiz timing XP (see above)
│   ├── levels.ts                    # XP -> level mapping
│   ├── team-codes.ts                # Shared WORD-NNNN join-code generator
│   ├── upload-constraints.ts         # Shared file-type/size limits for chat & messages
│   ├── require-auth.ts / require-instructor.ts
│   └── types.ts
├── scripts/
│   ├── seed.ts                     # Seeds test-cohort only — sessions + achievements
│   ├── schema.sql                   # NOT the full live schema — see caveat below
│   ├── migration-*.sql               # Tracked migrations, run once each, never edited after
│   └── patch-sN-slide-sync.ts        # One-off achievement-reconciliation patches, see below
├── CLAUDE.md                        # this file
├── AGENTS.md                        # shorter agent-facing reference — keep in sync with this file
├── ONBOARDING.md                     # handover history + working style + status snapshot
└── ROADMAP.md                        # original build plan (may be stale post-handover)
```

**Schema caveat:** `scripts/schema.sql` was the *original* schema. Two tables that exist in production today — `team_messages` and `instructor_broadcasts`'s successor `instructor_messages` (see Messaging below), plus others — were created via ad-hoc SQL / are only in `migration-*.sql` files, not fully reflected in `schema.sql`. **Don't trust `schema.sql` as the single source of truth for the live schema** — cross-reference the `migration-*.sql` files (all in the repo, run once each, in no strict enforced order but roughly chronological) or just query the live database.

### Naming conventions

- Files: kebab-case (`team-setup`, `supabase-server.ts`)
- Components: PascalCase (`ScreenshotForm.tsx`)
- Functions: camelCase
- Database tables and columns: snake_case
- Achievement slugs: kebab-case, historically prefixed by the session number they were *originally* authored under (e.g. `s5-ready-check`) — **this prefix does NOT necessarily match the achievement's current `session_number`** column, because the whole curriculum got reordered multiple times after slugs were assigned. Always trust the `session_number` column and `sort_order`/`block_number`, never the slug prefix, when reasoning about where content currently lives.
- Environment variables: SCREAMING_SNAKE_CASE

### TypeScript

- Use strict mode (default in `create-next-app`)
- Define database row types in `lib/types.ts` matching the schema exactly
- Avoid `any`. If you must, comment why.
- Avoid `as` casts unless interfacing with an untyped library

## Messaging — two systems, don't confuse them

- **Team peer chat** (`team_messages` table, `app/api/chat/*`, the "Team" tab in `components/TeamChat.tsx`): students on the same team chatting with each other. Always two-way. Gated by the per-cohort `cohorts.chat_enabled` toggle (instructor dashboard header).
- **Instructor <-> student messaging** (`instructor_messages` table, `app/api/messages/*` for students, `app/api/instructor/messages/*` for the instructor, the "Instructor" tab in `TeamChat.tsx` on the student side, `components/instructor/MessagesTab.tsx` on the instructor side): **two-way**, cohort-scoped. One row shape covers three cases via `sender` + `student_id`: `sender='instructor', student_id=null` is a broadcast to everyone in the cohort; `sender='instructor', student_id=X` is a private DM to student X; `sender='student', student_id=X` is always that student messaging the instructor (students never message each other here — that's what team chat is for). This **replaced** an older `instructor_broadcasts` table that was global (no `cohort_id` at all!) and one-way only — if you ever see references to `instructor_broadcasts` or a "broadcast bar" in old comments/history, that's the predecessor, fully removed.
- Unread tracking: `instructor_messages.read_by_instructor` (default `true`, explicitly `false` on student-sent rows) powers a `Messages (N new)` tab badge and a per-student red-dot indicator, mirroring the existing `Submissions (N pending)` pattern. There is no equivalent read-tracking for students (they just see a merged, chronological thread of broadcasts + their own private messages).

## Polling intervals — tuned down deliberately, don't casually speed up

This app is fully dynamic (nothing static except a couple of auth pages), and every poll is a real Vercel Function Invocation + Active CPU cost. A previous usage scare (both the free tier's Invocations and Active CPU limits got hit in the same month) led to two concrete fixes — know about both before touching polling intervals or adding new ones:

1. **`TeamChat.tsx` polls fast (3–4s) only while its panel is open, and drops to a 20s interval while collapsed** — most of a class session is spent with it closed, and the unread badge still updates, just with more delay. Don't remove this collapsed/open distinction.
2. **Every student's dashboard `<Link>` to an achievement's detail page had `prefetch={false}` added.** Next.js prefetches every visible `<Link>` by default; with 15–30+ achievement cards on screen and constant poll-driven re-renders, this was silently the single largest line item in the app's entire Vercel usage (129K/week, more than all chat traffic combined) before the fix. **Any new `<Link>` rendered in a loop over a list of items needs the same `prefetch={false}` treatment** unless you have a specific reason to want prefetching.

Other pollers (`UnlockPoller`, `PendingPoller`, `BonusToaster`, the instructor dashboard's own message/refresh polls) run at 8–10s. The leaderboard's 5s poll was deliberately left alone — it's a single always-open projector display, not multiplied per student, so near-live-ness there is worth the cost.

If you're investigating a usage/cost issue, Vercel's **Observability** tab (project dashboard → Observability → Vercel Functions insight) gives a per-route invocation breakdown — free on all plans, though deeper metrics (per-path latency, longer retention) require the paid **Observability Plus** add-on.

## Syncing achievements to the final slide decks

A large part of this project's history has been reconciling the `achievements` table against a set of "final" slide decks per session (in a `Final Slides_FW/` folder, one `.pptx` per session, plus a `Final_Project.pptx`). **If more decks arrive, or existing ones get revised, follow this same process:**

1. **The slide deck is ground truth**, not the current database state.
2. **Curriculum reorders happen.** A deck's content may live at a *different* `session_number` in the DB than the deck's own position implies — compare by content family (slug prefix + subject matter), not by whichever number currently holds it. If content is at the wrong `session_number`, the instructor moves it via the dashboard's drag-and-drop session reorder (backed by `reorder_cohort_sessions()`, a single-transaction Postgres function — see `migration-session-reorder.sql`), then you verify it landed correctly before proceeding.
3. **Reconcile one inconsistency at a time.** For every missing or inconsistent achievement, present multiple-choice options with one clearly flagged as recommended, and wait for a decision before moving to the next. Don't batch decisions unless explicitly told to.
4. Extract slide text by unzipping the `.pptx` and regexing `<a:t>(.*?)</a:t>` out of `ppt/slides/slideN.xml`, in numeric order.
5. Once decisions are made: write a one-off `scripts/patch-sN-slide-sync.ts` (see existing ones for the pattern — `TO_DELETE`/`UPDATES`/`NEW_ACHIEVEMENTS`/`FINAL_ORDER`), run it against `test-cohort` **only**, then update `scripts/seed.ts` to match exactly so it stays reproducible. Verify with `npx tsc --noEmit`, `npx next build`, and re-running `seed.ts` (should report 0 `sort_order` backfills once `seed.ts` matches the live DB).
6. Achievement descriptions in this app are always short first/second-person paraphrases of the slide's content, never verbatim slide text — that's the established convention, not a bug when wording doesn't match character-for-character.
7. **Only ever apply these patches against `test-cohort`.** Never touch a real, in-use cohort's achievements without explicit, scoped confirmation — and never do anything destructive to any cohort with real student data without stopping to confirm first.

See `ONBOARDING.md` for exactly which sessions are done vs. still pending as of the handover.

## Don't touch list

- `.env.local` — never commit, never log, never embed in client code
- `.env*` files generally
- `node_modules/`
- Once a database migration is applied to production Supabase, do not edit it retroactively — write a new one
- Anyone's submitted screenshots in the `screenshots` bucket — read-only from the app's perspective
- A cohort with real students/teams in it — archive, don't hard-delete; hard-delete is only for genuinely empty cohorts

## What this deliberately does not have

These were considered and intentionally left out. Do not add them without an explicit decision:

- Real-time websocket subscriptions (polling is enough — see "Polling intervals" above for the actual tuned values)
- Email confirmation on signup (would slow down Session 1 registration)
- Password reset flows (instructor manually resets via Supabase dashboard if needed)
- Per-student leaderboards (XP is team-only)
- Mobile app
- Internationalization
- Dark mode toggle (default to a dark-leaning palette since the projector view sits over class)
- Custom RLS policies (RLS is *enabled* as a safety net — see above — but the service-role backend remains the actual security boundary; no policies are defined)
- Vercel Blob storage (everything goes through Supabase Storage's `screenshots` bucket instead)

## Failure modes to watch for

- **Service-role key in the client bundle.** Check the Network tab and the `.next/static` chunks. The key string should never appear.
- **Race condition on team formation.** Two students trying to be the last member of the same team at the same moment. The trigger handles this — but the API route should surface the error clearly.
- **Duplicate submissions.** The unique constraint catches them, but the API should return a friendly "already done" response, not a 500.
- **Leaderboard caching.** Next.js loves to cache. The leaderboard route must opt out: `export const dynamic = 'force-dynamic'` and `export const revalidate = 0`.
- **Storage bucket permissions.** Public read enabled or screenshots break. Verify after every Supabase config change. Note: the `screenshots` bucket's own MIME allow-list may be narrower (e.g. png/jpeg/webp only, no gif/pdf) than what the app's code claims to support, and its size limit may be smaller than the app's own check — this is a known, longstanding gap, not something recently introduced.
- **Session activation drift.** Only one session can be `is_active = true` (well, one `active_session_id`) per cohort at a time.
- **Slug prefix vs. actual session_number.** See "Naming conventions" above — don't infer an achievement's current session from its slug.

## How to handle ambiguity

When this file or `ROADMAP.md` doesn't cover a decision:

1. **Default to the simpler option** between two viable approaches
2. **Default to consistency** with existing patterns in the codebase
3. **If still unclear, ask** — don't guess on architecture decisions, and don't guess on anything destructive or hard to reverse

## Instructor collaboration

Some steps require actions that only the instructor/owner can take (e.g. Supabase/Vercel dashboard actions, running a SQL migration, approving a destructive operation). When a task requires one of these:

- **Stop and ask.** Do not skip or guess. Prompt them with exactly what they need to do, step by step, then wait for confirmation before continuing.
- **Be specific:** tell them where to click, what to paste, and what to copy back. Don't assume familiarity with the tool.
- Before any destructive/hard-to-reverse action (dropping data, force-pushing, deleting a cohort with real students, rotating a shared secret), pause and confirm — even if you're fairly sure it's fine.

## Working rhythm

- **At session start:** read this file, then `ONBOARDING.md` (if present), then `ROADMAP.md`, then check recent commits for current status.
- **Commit often; push only when explicitly told to.** This project's own commit history has detailed messages explaining the "why" behind each change — when in doubt about the history of a decision, `git log` is more reliable than any doc.
- **Before destructive operations** (truncating tables, force-pushes, deleting files, deleting a cohort), pause and confirm.
- **When testing DB changes, use `test-cohort`.** Set up test data, verify, then clean it up afterward — don't leave test rows behind in a real cohort.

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

# Onboarding — vibe-xp

Welcome. This project was just handed over from its original builder (Artin) to you, full ownership transferred across GitHub, Vercel, and Supabase. This doc is the "here's what you're inheriting" note — read it once, then `CLAUDE.md` and `AGENTS.md` are the living references for day-to-day work (Claude Code reads those automatically at the start of every session).

## Status snapshot, as of the handover

**Sessions 1–7 are fully reconciled** against their final slide decks (achievements match the decks exactly — titles, XP, questions, wording, everything).

**Not yet done:**
- **Sessions 8, 9, 10** are not in the database at all right now — they were deliberately removed because they hadn't been reviewed against a finalized slide deck yet. There are some leftover files (`scripts/seed-s8.ts`, `seed-s9.ts`, `seed-s10.ts`, `seed-s2-rewrite.ts`) from a much earlier point in the project (June, before the current slide-sync process even existed) — **these are stale drafts, not current work**. Ignore or delete them; don't seed from them without re-checking against whatever final deck eventually shows up. The pattern to actually use, once decks for these sessions exist, is described in `CLAUDE.md` under "Syncing achievements to the final slide decks."
- **`Final_Project.pptx`** exists in the slide decks folder but has never been reviewed/reconciled at all.
- The **`screenshots` Supabase Storage bucket's own MIME allow-list** is narrower than what the app's code claims to support (missing `gif`/`pdf`, and its size cap is smaller than the app's own 10MB check) — a longstanding, never-fixed gap. Worth fixing if file uploads ever silently fail for those types.

## How this project was actually built

A few things worth knowing about the working process, so you can decide what to keep and what to change for yourself:

- **Everything was tested against `test-cohort` first, verified, then either propagated or left alone** — a real, in-use cohort's data was never touched without explicit, narrowly-scoped confirmation. If you're using an AI coding assistant the same way, keep this boundary. It's the single most important safety habit from this project's history.
- **Destructive or hard-to-reverse actions (hard deletes, force-pushes, schema migrations) always got a pause-and-confirm step first**, even when the assistant was fairly confident. Recommend keeping that habit.
- **Migrations were never edited after being applied to production** — always a new migration file instead. `scripts/migration-*.sql` is the paper trail; some of it isn't reflected in `scripts/schema.sql`, which went stale early on. Don't trust `schema.sql` as the ground truth for the live schema — cross-reference the migration files or just query the database directly.
- **Commit messages are unusually detailed** in this repo's history — when you want the full "why" behind a decision, `git log` (and reading the actual commit body, not just the subject line) is more reliable than any doc, including this one.
- **The slide-deck reconciliation work** (Sessions 1–7) followed a specific, repeatable process — described in full in `CLAUDE.md`. If more decks show up, or existing ones get revised, that same process is what to follow: deck is ground truth, compare by content family (not by whatever session number currently holds something, since the curriculum got reordered more than once), resolve one inconsistency at a time with a recommended default offered, patch `test-cohort`, then update `scripts/seed.ts` to match.
- **A Vercel free-tier usage scare** happened partway through (both Function Invocations and Fluid Active CPU limits got hit in the same month). Two real fixes came out of it — a hybrid fast/slow polling rate on the chat widget, and disabling Next.js's default link-prefetching on a loop-rendered list of achievement cards (this alone was the single largest line item in the app's usage, more than all the chat traffic combined). Both are described in `CLAUDE.md` under "Polling intervals" — worth reading before touching any polling interval or adding a new one, and worth periodically checking Vercel's Observability tab (Vercel Functions insight, per-route invocation breakdown) if usage climbs again.

## Where things are, at a glance

- **`docs/adding-achievements.md`** — **read this one specifically if you'll be adding or editing achievements from a description, session outline, or slide deck** (which is most of what this project's day-to-day work has actually been). It's the single most reused piece of knowledge from this project's history: how to pick the right `proof_type`, the exact `proof_config` shapes, how XP multipliers/bonuses layer on top automatically, and the full slide-deck-to-database workflow.
- **`CLAUDE.md`** — the durable architecture/conventions reference. Start here for any actual development work.
- **`AGENTS.md`** — a shorter, quicker-reference version of the same facts.
- **`ROADMAP.md`** — the *original* build plan from before this project existed in its current form. Treat it as historical background, not a current task list — a lot has changed since it was written.
- **`git log`** — the most reliable source of "why was this built this way," given how detailed the commit history is.

## What to do first

1. Read `CLAUDE.md` in full.
2. Confirm you can log into the instructor dashboard and see real cohort data (teams, achievements) — if you haven't already done this smoke test post-transfer, do it now.
3. Confirm a small commit/push actually triggers a Vercel deployment (this is the one thing that can silently break when a GitHub repo changes owners).
4. Decide whether to rotate `INSTRUCTOR_PASSCODE` — it was kept as-is during the handover for continuity, meaning the previous owner still knows the current value. Purely your call, no urgency.

# Adding achievements — the mental model

This is the specific knowledge for turning "here's a new achievement" (a plain description, a session outline, or a slide deck) into a working row in the `achievements` table. It's the single most reused skill across this project's history — read this before adding or editing any achievement.

## The `achievements` table, precisely

```sql
create table achievements (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid references cohorts(id) on delete cascade,  -- per-cohort, not global
  slug text not null,                -- unique per (cohort_id, slug), not globally unique
  session_number int not null,
  block_number int not null,
  title text not null,
  description text not null,
  xp int not null,
  proof_type text not null,
  proof_config jsonb not null default '{}',
  is_secret boolean default false,
  is_active boolean default true,
  is_unlocked boolean not null default false,  -- per-cohort unlock state
  sort_order int
);
```

(Assembled from `scripts/schema.sql` + `scripts/migration-per-cohort-achievements.sql` — `schema.sql` alone is stale, see `CLAUDE.md`.)

- **`cohort_id`** — every achievement belongs to exactly one cohort. The *same slug* can exist once per cohort as independent rows (e.g. `test-cohort`'s `s6-ready-check` and a real cohort's `s6-ready-check` are different rows, independently editable/lockable).
- **`session_number`** — which of the 10 sessions this belongs to. **Trust this column, not the slug prefix** (see "Slugs" below).
- **`block_number`** — groups achievements within a session, matching the slide deck's own block structure (Block 0 setup, Block 1 the core activity, etc.). Achievements in the same block are typically shown together.
- **`sort_order`** — display order *within the whole session* (not just within a block), assigned sequentially to match the deck's actual sequence.
- **`xp`** — the **base** value. Never pre-multiply this. See "XP mechanics" below.
- **`is_secret`** — hides it from the "next achievement to unlock" preview shown in the instructor dashboard's unlock menu (used for hidden bonus achievements).
- **`is_active`** — whether the row is currently live (removed achievements are usually just deleted outright rather than deactivated, since we've never needed to keep dead rows around).
- **`is_unlocked`** — per-cohort progressive-release state, toggled via the instructor dashboard's "Release Next" / "Retract Last" controls, which walk non-secret achievements in `sort_order`.

## Picking the right `proof_type`

The dispatcher (`lib/dispatch-validator.ts`) switches on `achievement.proof_type` directly:

| `proof_type` | Behavior | Real usage in this project |
|---|---|---|
| **`instructor_flag`** | Always "valid" immediately, but lands in the **pending queue** for a human to review and approve. The *actual* form shown to the student is controlled by `proof_config.form_type` (see below) — `instructor_flag` is a wrapper, not a form type itself. | **123 of ~157 achievements.** The default choice whenever a human should eyeball the proof before XP is awarded — screenshots, written answers, "did the whole team actually do this," etc. |
| **`checklist`** (bare, not wrapped) | Self-attested, **auto-approved instantly** once every item is ticked. No human review at all. | 17 uses. Only for things a student can be trusted to self-report honestly — safety confirmations ("I will never paste personal info"), simple readiness gates, "I understand X." |
| **`quiz`** | Auto-graded by correctness. Each question has its own XP and a time-decay curve (full XP if answered ≤20s, decaying linearly to 1 by 60s, **0 if wrong or unanswered regardless of time** — see `lib/quiz-xp.ts`). | 16 uses. Any multiple-choice / myth-or-fact check. |
| `screenshot`, `fields`, `url`, `text` (bare, unwrapped) | The validator dispatch technically supports these directly (auto-approved, no human review) — `validateScreenshot`/`validateFields`/`validateUrl`/`validateText` in `lib/validators.ts`. | **Essentially never used bare in practice** — exactly one exception exists in the whole seed file, and it's system-triggered (awarded by the team-join flow itself, not through a student-facing form). **Don't reach for these bare unless you have a specific, deliberate reason to skip human review** — the established convention is to wrap screenshot/fields/url proofs in `instructor_flag` instead, even when the review is usually a rubber stamp. |
| **`composite`** | Requires **two** proof pieces together (e.g. a screenshot *and* some typed fields). Always used wrapped in `instructor_flag` in practice. | Used when a single screenshot alone doesn't capture enough (e.g. also asking "what prompt did you use"). |

**In short: `instructor_flag` is the default. Reach for bare `checklist` or `quiz` only when the achievement is genuinely self-gradable.**

## `proof_config` shapes, one per `form_type`

```ts
// instructor_flag + screenshot — the most common shape by far
{ form_type: "screenshot" }

// instructor_flag + fields — open-ended written answers, reviewed by a human
{ form_type: "fields", fields: ["Question or prompt shown to the student", "..."] }

// bare checklist — self-attested, auto-approved
{ items: ["Thing the student ticks off", "..."] }

// instructor_flag + checklist — same shape, but a human confirms it actually happened
// (e.g. a whole-team "did you actually present?" gate)
{ form_type: "checklist", items: ["...", "..."] }

// instructor_flag + composite — screenshot AND fields together
{ form_type: "composite", require: ["screenshot", "fields"], fields: ["..."] }
// or checklist AND fields together:
{ form_type: "composite", require: ["checklist", "fields"], items: ["..."], fields: ["..."] }

// quiz — one or more questions, each independently timed/scored
{
  questions: [
    { question: "...", options: ["...", "..."], correct_index: 0, xp: 1 },
  ],
}
```

## XP mechanics — don't double-apply anything

The `xp` column is the **base** value exactly as described in the source material. Two separate systems apply *on top* of it automatically at submission/confirmation time — never bake either into the seed value:

1. **Team-size multiplier** (`lib/team-xp.ts`, `applyTeamMultiplier`): `base × (cohort.max_team_members / actual member count)`. Smaller teams earn proportionally more per submission so a solo member isn't disadvantaged.
2. **Cross-cohort speed-rank bonus** (`lib/rank-bonus.ts`): the Nth student in the *whole cohort* to get a given achievement confirmed earns a flat bonus on top. Recalculated on every confirm/reject/retract. Submissions with zero base XP (e.g. a quiz answered entirely wrong) are excluded from ranking — no rank, no bonus.

For a `quiz` achievement specifically: **the achievement's own `xp` should equal the sum of each question's `xp`** — this is enforced automatically when editing quiz questions from the instructor dashboard (it recomputes on save), so if you're hand-writing a seed entry, just make sure the two numbers agree yourself.

## Slugs — a historical gotcha

Slugs are kebab-case and were historically prefixed with the achievement's *original* session number (e.g. `s6-ready-check`). **After this project's curriculum got reordered more than once, that prefix stopped matching the achievement's actual `session_number` column.** `s6-ready-check` really lives at `session_number: 7` today. Never infer where an achievement belongs from its slug — always check the `session_number` column.

For brand-new achievements going forward, just prefix with whatever the achievement's *actual current* session number is. There's no cleverness needed here, just don't assume an old slug still means what it says.

## A real worked example (from `test-cohort`, Session 7)

```ts
// bare checklist — self-attested, instant approval
{
  slug: "s6-ready-check",
  session_number: 7,
  block_number: 0,
  title: "Ready Check",
  description: "You're set up and ready to debug — tick all four to log in for the day.",
  xp: 10,
  proof_type: "checklist",
  proof_config: {
    items: [
      "VS Code + Codex open and signed in",
      "Session 6 folder still alive — the game survived!",
      "New folder created: session-7-debug",
      "I know where pages open in the browser",
    ],
  },
  is_secret: false,
},

// quiz — auto-graded, two questions, 1 XP each -> achievement xp = 2
{
  slug: "s6-bug-report-check",
  session_number: 7,
  block_number: 1,
  title: "Bug Report Check",
  description: "Two quick myth-or-fact questions about what makes a useful bug report.",
  xp: 2,
  proof_type: "quiz",
  proof_config: {
    questions: [
      { question: "\"It doesn't work\" is a useful bug report.", options: ["Myth", "Fact"], correct_index: 0, xp: 1 },
      { question: "Pasting the error text to the AI helps it fix the problem.", options: ["Myth", "Fact"], correct_index: 1, xp: 1 },
    ],
  },
  is_secret: false,
},

// instructor_flag + screenshot — the default, most common pattern
{
  slug: "s6-first-fix",
  session_number: 7,
  block_number: 1,
  title: "First Fix",
  description: "Build the tiny countdown timer, find one rough edge, and fix it by naming the symptom — upload before-and-after screenshots.",
  xp: 5,
  proof_type: "instructor_flag",
  proof_config: { form_type: "screenshot" },
  is_secret: false,
},
```

## The end-to-end process

Whether you're handed a plain description, a session outline, or a slide deck:

1. **Read/extract the source material.** For a `.pptx`: unzip it and regex `<a:t>(.*?)</a:t>` out of `ppt/slides/slideN.xml`, in numeric order — see `CLAUDE.md`'s "Syncing achievements to the final slide decks" section for the full deck-reconciliation workflow (curriculum reorders, ground-truth rules, one-decision-at-a-time process).
2. **For each achievement, decide:** title, a short first/second-person **paraphrase** (never verbatim slide text — that's this project's deliberate convention), the XP value, the right `proof_type` + `proof_config` (using the table above), and which `block_number` it belongs to.
3. **Confirm the actual `session_number`.** Don't assume from context — verify against the live database, especially if the curriculum has been reordered before.
4. **Write the entry** into `scripts/seed.ts` (new achievement) or a one-off `scripts/patch-sN-slide-sync.ts` (editing/removing existing ones — see existing patch scripts for the `TO_DELETE`/`UPDATES`/`NEW_ACHIEVEMENTS`/`FINAL_ORDER` pattern). Assign `sort_order` via a `FINAL_ORDER` slug list matching the deck's real sequence.
5. **Run it against `test-cohort` only.** Never target a real, in-use cohort directly.
6. **Verify:** query the DB directly to eyeball the result, `npx tsc --noEmit`, `npx next build`, then re-run `scripts/seed.ts` — it should report **0 `sort_order` backfills**, confirming `seed.ts` now matches the live DB exactly (this is how you know the seed file and the database agree).
7. **Commit** (push only when told to).

## Getting content from `test-cohort` into a real cohort

`scripts/seed.ts` **only ever targets `test-cohort`** — it's the template, never a real cohort directly. To get achievements into an actual in-use cohort, use one of the two copy functions in `lib/cohort.ts` (both exposed through the instructor dashboard's cohort/session management UI, not run by hand):

- **`copyCohortContent(source, target)`** — wipes the target cohort's sessions/achievements/submissions and replaces them with a full copy of the source's. Used when creating a brand-new cohort "from a template."
- **`copySessionAchievements(source, sourceSessionNumber, target, targetSessionNumber)`** — copies just one session's achievements into an already-existing target session. Used to backfill/update a single session in a cohort that already exists.

Both start every copied achievement `is_unlocked: false` — the instructor still has to release them progressively in the new cohort, same as always.

## Safety rules (don't skip these)

- **`test-cohort` only**, always, for any experimentation or verification.
- **Never touch a real cohort's achievement/session data without explicit, narrowly-scoped confirmation** — this includes via the copy functions above.
- When reconciling against a deck and something is ambiguous or inconsistent, **present it as a decision with a recommended default, one at a time** — don't batch multiple open questions, and don't guess silently on anything that changes what's scored or how much XP something is worth.

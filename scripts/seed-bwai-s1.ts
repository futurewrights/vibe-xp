/**
 * Build with AI — Session 1: "Discover & Judge"
 *
 * Idempotent: upserts by (cohort_id, slug) for achievements, and by
 * (cohort_id, session_number) for the session. Re-running updates rows in
 * place rather than duplicating them.
 *
 * Targets ONLY the BWAI-TEMPLATE cohort — never a real cohort directly (see
 * CLAUDE.md, "Adding a Build with AI session"). All 10 activities start
 * locked; the instructor unlocks them from the dashboard as usual.
 *
 * Run: npx ts-node scripts/seed-bwai-s1.ts
 */

import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";
import * as path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const TEMPLATE_JOIN_CODE = "BWAI-TEMPLATE";
const SESSION_NUMBER = 1;
const SESSION_TITLE = "Discover & Judge";

const WHAT_I_DID_FIELD = "What I did (told it to fix / undid it / kept it on purpose)";

const ACHIEVEMENTS = [
  {
    slug: "d1-caught-it",
    activity_code: "D1-01",
    title: "Caught It",
    description: "Record your best catch from the Break the AI challenge.",
    block_number: 2,
    sort_order: 1,
    activity_type: "catch",
    ai_use: "no_ai",
    xp: 15,
    lo_tags: ["LO1"],
    criteria_tags: [4, 2],
    proof_type: "fields",
    proof_config: {
      fields: ["AI did", "I noticed because", WHAT_I_DID_FIELD, "This tells me AI can't"],
    },
  },
  {
    slug: "d1-ai-basics",
    activity_code: "D1-02",
    title: "AI Basics",
    description: "Three quick questions about working with Codex.",
    block_number: 2,
    sort_order: 2,
    activity_type: "quick_check",
    ai_use: "no_ai",
    xp: 15,
    lo_tags: ["LO1"],
    criteria_tags: [2],
    proof_type: "quiz",
    proof_config: {
      questions: [
        {
          question: "Codex says: \"Done! Your game works perfectly.\" What should you do?",
          options: ["Trust it and move on", "Test the game yourself", "Ask Codex if it's really sure", "Start a new chat"],
          correct_index: 1,
          xp: 5,
        },
        {
          question: "Which of these can Codex see?",
          options: ["The weather outside", "The files in your project folder", "What you told it yesterday in a different chat", "Your friend's screen"],
          correct_index: 1,
          xp: 5,
        },
        {
          question: "Why can AI sound sure but still be wrong?",
          options: ["It's lying on purpose", "It predicts likely words and doesn't check facts", "It's broken", "It only works with the internet on"],
          correct_index: 1,
          xp: 5,
        },
      ],
    },
  },
  {
    slug: "d1-first-build",
    activity_code: "D1-03",
    title: "First Build",
    description: "Build Guess My Number. Fill in Before first, then prompt Codex, then check.",
    block_number: 3,
    sort_order: 3,
    activity_type: "build_log",
    ai_use: "ai_helps",
    xp: 15,
    lo_tags: ["LO3"],
    criteria_tags: [5, 4, 1],
    proof_type: "build_log",
    proof_config: {
      before_fields: ["change", "idea_source", "check_plan"],
      idea_source_options: ["me", "ai", "both"],
      require_screenshot: true,
    },
  },
  {
    slug: "d1-not-in-the-prompt",
    activity_code: "D1-04",
    title: "Not in the Prompt",
    description: "Compare your app with the Prompt Card. Find one thing the AI did that wasn't in the prompt, and decide what to do about it.",
    block_number: 3,
    sort_order: 4,
    activity_type: "catch",
    ai_use: "no_ai",
    xp: 10,
    lo_tags: ["LO1"],
    criteria_tags: [4],
    proof_type: "composite",
    proof_config: {
      require: ["fields", "screenshot"],
      fields: ["AI did", "I noticed because", WHAT_I_DID_FIELD],
    },
  },
  {
    slug: "d1-layer-detective",
    activity_code: "D1-05",
    title: "Layer Detective",
    description: "Three quick questions about which file changes what.",
    block_number: 4,
    sort_order: 5,
    activity_type: "quick_check",
    ai_use: "no_ai",
    xp: 15,
    lo_tags: ["LO5"],
    criteria_tags: [2],
    proof_type: "quiz",
    proof_config: {
      questions: [
        {
          question: "You want the buttons to be orange. Which file changes?",
          options: ["HTML", "CSS", "JS"],
          correct_index: 1,
          xp: 5,
        },
        {
          question: "You want the secret number to go up to 50. Which file changes?",
          options: ["HTML", "CSS", "JS"],
          correct_index: 2,
          xp: 5,
        },
        {
          question: "You want to add a Hint button that tells you when you're close. Which files change?",
          options: ["HTML only", "CSS only", "HTML and JS", "CSS and JS"],
          correct_index: 2,
          xp: 5,
        },
      ],
    },
  },
  {
    slug: "d1-look-change",
    activity_code: "D1-06",
    title: "Look Change",
    description: "Make one change to how your game looks. Fill in Before, then prompt Codex, then check.",
    block_number: 6,
    sort_order: 6,
    activity_type: "build_log",
    ai_use: "ai_helps",
    xp: 20,
    lo_tags: ["LO3"],
    criteria_tags: [4, 3],
    proof_type: "build_log",
    proof_config: {
      before_fields: ["change", "idea_source", "check_plan"],
      idea_source_options: ["me", "ai", "both"],
      require_screenshot: true,
    },
  },
  {
    slug: "d1-behaviour-change",
    activity_code: "D1-07",
    title: "Behaviour Change",
    description: "Make one change to how your game behaves. Fill in Before, then prompt Codex, then check. Then explain how it works.",
    block_number: 6,
    sort_order: 7,
    activity_type: "build_log",
    ai_use: "ai_helps",
    xp: 20,
    lo_tags: ["LO3", "LO5"],
    criteria_tags: [2, 4],
    proof_type: "build_log",
    proof_config: {
      before_fields: ["change", "idea_source", "check_plan"],
      idea_source_options: ["me", "ai", "both"],
      require_screenshot: true,
      explain: {
        template: "This change was in the ___ file, because ___. When the user ___, the app checks ___, remembers ___, and shows ___.",
        rating_xp: { independent: 10, guided: 5, not_yet: 0 },
      },
    },
  },
  {
    slug: "d1-checkpoint-1",
    activity_code: "D1-08",
    title: "Checkpoint 1",
    description: "Work through Show, Explain and Change on your own and record every part here.",
    block_number: 7,
    sort_order: 8,
    activity_type: "checkpoint",
    ai_use: "ai_helps",
    xp: 25,
    lo_tags: ["LO3", "LO5"],
    criteria_tags: [2],
    proof_type: "checkpoint",
    proof_config: {
      show: {
        prompt: "Does your app meet your requirement?",
        options: ["yes", "partly", "no"],
        require_screenshot: true,
        xp: 5,
      },
      explain: {
        questions: [
          "What happens, step by step, when you click Guess?",
          "Which file did your change touch, and why?",
          "What did AI get right or wrong, and how did you check?",
        ],
        xp_each: 5,
      },
      change: {
        tasks: [
          "Show the last guess under the box",
          "Make the win message bigger and green",
          "Show 'Last chance!' after 4 attempts",
        ],
        xp: 5,
        task_label: "Pick one you haven't done today",
      },
      allow_extra_changes: true,
    },
  },
  {
    slug: "d1-capstone-picks",
    activity_code: "D1-09",
    title: "Capstone Picks",
    description: "Read the one-page summaries, then pick your project.",
    block_number: 8,
    sort_order: 9,
    activity_type: "milestone",
    ai_use: "no_ai",
    xp: 20,
    lo_tags: [],
    criteria_tags: [3],
    proof_type: "instructor_flag",
    proof_config: {
      form_type: "fields",
      fields: ["My first choice is", "because", "My second choice is"],
    },
  },
  {
    slug: "d1-exit-reflection",
    activity_code: "D1-10",
    title: "Exit Reflection",
    description: "Before you go, fill in all three.",
    block_number: 9,
    sort_order: 10,
    activity_type: "reflect",
    ai_use: "no_ai",
    xp: 10,
    lo_tags: [],
    criteria_tags: [],
    proof_type: "fields",
    proof_config: {
      fields: ["One thing AI did well today", "One thing I had to check or fix", "One question I still have"],
    },
  },
];

async function main() {
  const { data: cohort, error: cohortErr } = await supabase
    .from("cohorts")
    .select("id, name, course_type")
    .eq("join_code", TEMPLATE_JOIN_CODE)
    .maybeSingle();
  if (cohortErr || !cohort) {
    console.error("Template cohort not found:", cohortErr?.message);
    process.exit(1);
  }
  if (cohort.course_type !== "build_with_ai") {
    console.error(`Cohort ${TEMPLATE_JOIN_CODE} is course_type "${cohort.course_type}", not "build_with_ai". Refusing to seed.`);
    process.exit(1);
  }

  // sessions' (cohort_id, session_number) unique constraint is deferrable
  // (to support atomic reorder swaps elsewhere), and Postgres refuses to use
  // a deferrable constraint as an ON CONFLICT arbiter — so upsert() won't
  // work here. Check-then-insert-or-update instead.
  const { data: existingSession } = await supabase
    .from("sessions")
    .select("id")
    .eq("cohort_id", cohort.id)
    .eq("session_number", SESSION_NUMBER)
    .maybeSingle();

  const sessionErr = existingSession
    ? (await supabase.from("sessions").update({ title: SESSION_TITLE }).eq("id", existingSession.id)).error
    : (await supabase.from("sessions").insert({ cohort_id: cohort.id, session_number: SESSION_NUMBER, title: SESSION_TITLE })).error;
  if (sessionErr) {
    console.error("Session upsert failed:", sessionErr.message);
    process.exit(1);
  }

  const rows = ACHIEVEMENTS.map((a) => ({
    cohort_id: cohort.id,
    slug: a.slug,
    session_number: SESSION_NUMBER,
    block_number: a.block_number,
    title: a.title,
    description: a.description,
    xp: a.xp,
    proof_type: a.proof_type,
    proof_config: a.proof_config,
    is_secret: false,
    is_active: true,
    is_unlocked: false,
    sort_order: a.sort_order,
    activity_code: a.activity_code,
    activity_type: a.activity_type,
    ai_use: a.ai_use,
    lo_tags: a.lo_tags,
    criteria_tags: a.criteria_tags,
  }));

  const { data: upserted, error: achErr } = await supabase
    .from("achievements")
    .upsert(rows, { onConflict: "cohort_id,slug" })
    .select("activity_code, title, proof_type, xp, is_unlocked, sort_order");
  if (achErr) {
    console.error("Achievement upsert failed:", achErr.message);
    process.exit(1);
  }

  console.log(`Cohort: ${cohort.name} (${cohort.id})`);
  console.log(`Session ${SESSION_NUMBER}: "${SESSION_TITLE}"`);
  console.table(
    (upserted ?? [])
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((a) => ({
        code: a.activity_code,
        title: a.title,
        proof_type: a.proof_type,
        xp: a.xp,
        locked: !a.is_unlocked,
      }))
  );
}

main();

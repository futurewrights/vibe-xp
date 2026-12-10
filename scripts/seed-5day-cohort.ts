/**
 * Seed the 5-day bootcamp's content into 5-day-cohort.
 *
 * Idempotent: upserts each day's session by (cohort_id, session_number) and
 * each card by (cohort_id, slug). A second run changes nothing.
 *
 * Per-day content lives in scripts/5day-content/. Adding a day means writing
 * its data module and adding it to DAYS below — no other changes here.
 *
 * NOTE: this is a deliberate, narrow exception to CLAUDE.md's "only ever seed
 * BWAI-TEMPLATE" rule, approved for this cohort only. It targets one hard-coded
 * cohort id and refuses to run against anything else.
 *
 * Run: npx tsx scripts/seed-5day-cohort.ts
 */

import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";
import * as path from "path";
import { DayContent } from "./5day-content/types";
import day2 from "./5day-content/day2";
import day3 from "./5day-content/day3";
import day4 from "./5day-content/day4";
import day5 from "./5day-content/day5";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// Confirmed in Phase 1.
const COHORT_ID = "f48d7560-4ba4-4290-82a4-bf40a7083030";
const EXPECTED_NAME = "5-day-cohort";

// Each new day gets appended here.
const DAYS: DayContent[] = [day2, day3, day4, day5];

// Only used to get a brand-new cohort started. Once a session is active,
// changing days is the instructor's job via the dashboard — re-seeding
// mid-course must never drag the class back to Day 2.
const INITIAL_ACTIVE_SESSION = 2;

async function main() {
  const { data: cohort, error } = await supabase
    .from("cohorts")
    .select("id, name, join_code, course_type, xp_enabled, active_session_id")
    .eq("id", COHORT_ID)
    .maybeSingle();

  if (error) throw error;
  if (!cohort) throw new Error(`No cohort with id ${COHORT_ID}.`);

  // Guards: the right cohort, the right course type, and XP genuinely off.
  if (cohort.name !== EXPECTED_NAME) {
    throw new Error(`Refusing: expected name "${EXPECTED_NAME}", found "${cohort.name}".`);
  }
  if (cohort.course_type !== "build_with_ai") {
    throw new Error(`Refusing: expected course_type "build_with_ai", found "${cohort.course_type}".`);
  }
  if (cohort.xp_enabled !== false) {
    throw new Error("Refusing: this cohort still has xp_enabled = true. Run migration-capstone.sql first.");
  }

  console.log(`Seeding ${cohort.name} (${cohort.join_code})\n`);

  let inserted = 0;
  let updated = 0;

  for (const day of DAYS) {
    // Sessions: (cohort_id, session_number) is a DEFERRABLE unique constraint,
    // and Postgres refuses a deferrable constraint as an upsert arbiter — so
    // check first, then update or insert.
    const { data: existingSession } = await supabase
      .from("sessions")
      .select("id")
      .eq("cohort_id", COHORT_ID)
      .eq("session_number", day.session_number)
      .maybeSingle();

    const sessionErr = existingSession
      ? (await supabase.from("sessions").update({ title: day.title }).eq("id", existingSession.id)).error
      : (
          await supabase
            .from("sessions")
            .insert({ cohort_id: COHORT_ID, session_number: day.session_number, title: day.title })
        ).error;

    if (sessionErr) throw new Error(`Session ${day.session_number}: ${sessionErr.message}`);
    console.log(`Day ${day.session_number} — ${day.title}  (${existingSession ? "updated" : "inserted"})`);

    for (const [i, card] of day.cards.entries()) {
      const row = {
        cohort_id: COHORT_ID,
        slug: card.slug,
        activity_code: card.activity_code,
        title: card.title,
        description: card.description,
        session_number: day.session_number,
        sort_order: i + 1,
        block_number: card.block_number,
        group_code: card.group_code,
        group_title: card.group_title,
        activity_type: "capstone",
        proof_type: "capstone",
        proof_config: card.config,
        ai_mode: card.ai_mode,
        ai_use: null,
        xp: 0,
        lo_tags: null,
        criteria_tags: null,
        is_unlocked: false,
        is_active: true,
        is_secret: false,
      };

      const { data: existing } = await supabase
        .from("achievements")
        .select("id")
        .eq("cohort_id", COHORT_ID)
        .eq("slug", card.slug)
        .maybeSingle();

      if (existing) {
        // Don't clobber the instructor's unlock state on a re-run.
        const { is_unlocked: _ignored, ...withoutUnlock } = row;
        const { error: updErr } = await supabase
          .from("achievements")
          .update(withoutUnlock)
          .eq("id", existing.id);
        if (updErr) throw new Error(`${card.activity_code}: ${updErr.message}`);
        updated++;
      } else {
        const { error: insErr } = await supabase.from("achievements").insert(row);
        if (insErr) throw new Error(`${card.activity_code}: ${insErr.message}`);
        inserted++;
      }

      const fieldCount =
        (card.config.submission?.fields?.length ?? 0) + (card.config.thinking?.fields?.length ?? 0);
      console.log(
        `   ${card.activity_code.padEnd(6)} ${card.group_code.padEnd(4)} ${String(fieldCount).padStart(2)} field(s)` +
          `${card.config.thinking ? " + thinking" : ""}  ${card.title}`
      );
    }
  }

  // Only set the active session when the cohort has none yet. Re-seeding
  // during the course leaves whatever day the instructor is on alone.
  if (cohort.active_session_id === null) {
    const { error: activeErr } = await supabase
      .from("cohorts")
      .update({ active_session_id: INITIAL_ACTIVE_SESSION })
      .eq("id", COHORT_ID);
    if (activeErr) throw new Error(`active_session_id: ${activeErr.message}`);
    console.log(`\nactive_session_id was null → set to ${INITIAL_ACTIVE_SESSION}.`);
  } else {
    console.log(`\nactive_session_id left as ${cohort.active_session_id} (the instructor owns this).`);
  }

  console.log(`Inserted ${inserted}, updated ${updated}.`);
  console.log("New cards start locked — unlock them from the instructor dashboard.");
}

main().catch((e) => {
  console.error(String(e?.message ?? e));
  process.exit(1);
});

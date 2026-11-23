/**
 * Idempotent: creates the "Build with AI" template cohort if it doesn't
 * already exist. Unlike scripts/seed.ts (the classic template), this script
 * creates NO sessions and NO achievements — Build with AI sessions are added
 * one at a time later, each via its own scripts/seed-bwai-sN.ts (see
 * CLAUDE.md, "Adding a Build with AI session").
 *
 * Run: npx ts-node scripts/seed-bwai-template.ts
 */

import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";
import * as path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const JOIN_CODE = "BWAI-TEMPLATE";
const NAME = "Build with AI — template";

async function main() {
  const { data: existing, error: findErr } = await supabase
    .from("cohorts")
    .select("id, name, course_type")
    .eq("join_code", JOIN_CODE)
    .maybeSingle();

  if (findErr) {
    console.error("Lookup failed:", findErr.message);
    process.exit(1);
  }

  if (existing) {
    if (existing.course_type !== "build_with_ai") {
      console.error(
        `A cohort with join code ${JOIN_CODE} already exists but is course_type "${existing.course_type}", not "build_with_ai". Not touching it.`
      );
      process.exit(1);
    }
    console.log(`Already exists: ${existing.name} (${existing.id}). Nothing to do.`);
    return;
  }

  const { data: created, error: insertErr } = await supabase
    .from("cohorts")
    .insert({ name: NAME, join_code: JOIN_CODE, course_type: "build_with_ai" })
    .select("id, name")
    .single();

  if (insertErr) {
    console.error("Create failed:", insertErr.message);
    process.exit(1);
  }

  console.log(`Created: ${created.name} (${created.id}), join code ${JOIN_CODE}. No sessions or achievements seeded.`);
}

main();

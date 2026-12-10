// Wipe 5-day-cohort's course content so it can be rebuilt from scratch.
//
// Deletes, for this cohort only and in dependency order: ratings,
// build_log_befores, submissions, manual_xp_grants, achievements, sessions —
// then clears active_session_id.
//
// KEEPS the cohort row, its students, their logins and all messages.
//
// Usage:
//   npx tsx scripts/reset-5day-cohort.ts             # dry run (default)
//   npx tsx scripts/reset-5day-cohort.ts --confirm   # actually delete
import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";
import * as path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// Confirmed in Phase 1. Hard-coded so this can never wander into another cohort.
const COHORT_ID = "f48d7560-4ba4-4290-82a4-bf40a7083030";
const EXPECTED_NAME = "5-day-cohort";
const EXPECTED_COURSE_TYPE = "build_with_ai";

const confirmed = process.argv.includes("--confirm");

async function main() {
  const { data: cohort, error } = await supabase
    .from("cohorts")
    .select("id, name, join_code, course_type, active_session_id")
    .eq("id", COHORT_ID)
    .maybeSingle();

  if (error) throw error;
  if (!cohort) throw new Error(`No cohort with id ${COHORT_ID}.`);

  // Refuse to touch anything that isn't exactly the cohort we mean.
  if (cohort.name !== EXPECTED_NAME) {
    throw new Error(`Refusing: expected name "${EXPECTED_NAME}", found "${cohort.name}".`);
  }
  if (cohort.course_type !== EXPECTED_COURSE_TYPE) {
    throw new Error(
      `Refusing: expected course_type "${EXPECTED_COURSE_TYPE}", found "${cohort.course_type}".`
    );
  }

  console.log(`Cohort: ${cohort.name} (${cohort.join_code})`);
  console.log(`  id=${cohort.id}  course_type=${cohort.course_type}  active_session_id=${cohort.active_session_id}`);
  console.log(confirmed ? "\nMODE: DELETING (--confirm given)\n" : "\nMODE: DRY RUN — nothing will be deleted\n");

  const { data: achievements } = await supabase
    .from("achievements")
    .select("id, activity_code, title")
    .eq("cohort_id", COHORT_ID);
  const achIds = (achievements ?? []).map((a) => a.id);

  const { data: students } = await supabase
    .from("students")
    .select("id, display_name")
    .eq("cohort_id", COHORT_ID);
  const studentIds = (students ?? []).map((s) => s.id);

  const { data: sessions } = await supabase
    .from("sessions")
    .select("id, session_number, title")
    .eq("cohort_id", COHORT_ID);

  // Counts first, so the dry run reports exactly what the real run would remove.
  const { count: ratingCount } = await supabase
    .from("ratings")
    .select("*", { count: "exact", head: true })
    .eq("cohort_id", COHORT_ID);

  const { count: beforeCount } = achIds.length
    ? await supabase.from("build_log_befores").select("*", { count: "exact", head: true }).in("achievement_id", achIds)
    : { count: 0 };

  const { count: submissionCount } = achIds.length
    ? await supabase.from("submissions").select("*", { count: "exact", head: true }).in("achievement_id", achIds)
    : { count: 0 };

  const { count: grantCount } = studentIds.length
    ? await supabase.from("manual_xp_grants").select("*", { count: "exact", head: true }).in("student_id", studentIds)
    : { count: 0 };

  console.log("Would delete:");
  console.log(`  1. ratings ................ ${ratingCount ?? 0}`);
  console.log(`  2. build_log_befores ...... ${beforeCount ?? 0}`);
  console.log(`  3. submissions ............ ${submissionCount ?? 0}`);
  console.log(`  4. manual_xp_grants ....... ${grantCount ?? 0}`);
  console.log(`  5. achievements ........... ${achIds.length}`);
  for (const a of achievements ?? []) console.log(`       ${a.activity_code ?? "—"}  ${a.title}`);
  console.log(`  6. sessions ............... ${(sessions ?? []).length}`);
  for (const s of sessions ?? []) console.log(`       Session ${s.session_number}: ${s.title}`);
  console.log(`  then active_session_id → null`);

  console.log("\nWould KEEP:");
  console.log(`  cohort row, ${studentIds.length} student(s) and their logins, all messages`);
  for (const s of students ?? []) console.log(`       ${s.display_name}`);

  if (!confirmed) {
    console.log("\nDry run complete. Re-run with --confirm to delete.");
    return;
  }

  // ── Delete, in dependency order ──
  // PostgREST builders are thenable rather than real Promises, hence PromiseLike.
  const step = async (label: string, run: () => PromiseLike<{ error: unknown }>) => {
    const { error: err } = await run();
    if (err) {
      console.error(`FAILED at ${label}:`, err);
      throw err;
    }
    console.log(`  deleted ${label}`);
  };

  await step("ratings", () => supabase.from("ratings").delete().eq("cohort_id", COHORT_ID));

  if (achIds.length) {
    // Note: the build_log_befores trigger blocks UPDATEs, not DELETEs.
    await step("build_log_befores", () =>
      supabase.from("build_log_befores").delete().in("achievement_id", achIds)
    );
    await step("submissions", () => supabase.from("submissions").delete().in("achievement_id", achIds));
  }

  if (studentIds.length) {
    await step("manual_xp_grants", () =>
      supabase.from("manual_xp_grants").delete().in("student_id", studentIds)
    );
  }

  await step("achievements", () => supabase.from("achievements").delete().eq("cohort_id", COHORT_ID));
  await step("sessions", () => supabase.from("sessions").delete().eq("cohort_id", COHORT_ID));
  await step("active_session_id → null", () =>
    supabase.from("cohorts").update({ active_session_id: null }).eq("id", COHORT_ID)
  );

  // Verify we actually ended up empty.
  const { count: achLeft } = await supabase
    .from("achievements")
    .select("*", { count: "exact", head: true })
    .eq("cohort_id", COHORT_ID);
  const { count: sessLeft } = await supabase
    .from("sessions")
    .select("*", { count: "exact", head: true })
    .eq("cohort_id", COHORT_ID);
  const { count: studentsLeft } = await supabase
    .from("students")
    .select("*", { count: "exact", head: true })
    .eq("cohort_id", COHORT_ID);

  console.log(`\nAfter: achievements=${achLeft} sessions=${sessLeft} students=${studentsLeft} (students should be unchanged)`);
  console.log("Reset complete.");
}

main().catch((e) => {
  console.error(String(e?.message ?? e));
  process.exit(1);
});

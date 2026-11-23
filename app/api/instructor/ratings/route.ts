import { createServerClient } from "@/lib/supabase-server";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

async function checkAuth() {
  const cookieStore = await cookies();
  return cookieStore.get("instructor_auth")?.value === process.env.INSTRUCTOR_PASSCODE;
}

// Only build_log's "explain" part carries a rating-dependent XP mapping today
// (proof_config.explain.rating_xp). Checkpoint ratings never change XP — "the
// level doesn't change XP" — so this intentionally does nothing for them.
async function recomputeRatingXP(
  supabase: ReturnType<typeof createServerClient>,
  submissionId: string,
  part: string
) {
  const { data: submission } = await supabase
    .from("submissions")
    .select("achievement_id, achievements(proof_type, proof_config)")
    .eq("id", submissionId)
    .single();
  if (!submission) return;

  const achievement = submission.achievements as unknown as {
    proof_type: string;
    proof_config: Record<string, unknown>;
  } | null;
  if (!achievement || achievement.proof_type !== "build_log" || part !== "explain") return;

  const explainConfig = achievement.proof_config.explain as { rating_xp?: Record<string, number> } | undefined;
  const map = explainConfig?.rating_xp;
  if (!map) return;

  const { data: rating } = await supabase
    .from("ratings")
    .select("level")
    .eq("submission_id", submissionId)
    .eq("part", part)
    .maybeSingle();

  const newRatingXp = rating ? (map[rating.level] ?? 0) : 0;
  await supabase.from("submissions").update({ rating_xp: newRatingXp }).eq("id", submissionId);
}

// GET ?cohort_id=... — all ratings for a cohort (Review/Students tabs read).
export async function GET(request: NextRequest) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const cohortId = request.nextUrl.searchParams.get("cohort_id");
  if (!cohortId) return NextResponse.json({ error: "Missing cohort_id." }, { status: 400 });

  const supabase = createServerClient();
  const { data, error } = await supabase.from("ratings").select("*").eq("cohort_id", cohortId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ratings: data ?? [] });
}

// POST — two shapes, discriminated by `type`:
//   { type: "submission", submission_id, part, criterion?, level, help_given?, example?, next_day_flag? }
//   { type: "observation", cohort_id, student_id, criterion, level, help_given?, example?, next_day_flag?, observer? }
export async function POST(request: Request) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = await request.json();
  const supabase = createServerClient();

  if (body.type === "observation") {
    const { cohort_id, student_id, criterion, level, help_given, example, next_day_flag, observer } = body;
    if (!cohort_id || !student_id || !level) {
      return NextResponse.json({ error: "Missing cohort_id, student_id, or level." }, { status: 400 });
    }
    const { error } = await supabase.from("ratings").insert({
      cohort_id,
      student_id,
      submission_id: null,
      achievement_id: null,
      part: null,
      criterion: criterion ?? null,
      level,
      help_given: help_given ?? null,
      example: example ?? null,
      next_day_flag: next_day_flag ?? null,
      observer: observer ?? null,
      source: "observation",
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (body.type === "submission") {
    const { submission_id, part, criterion, level, help_given, example, next_day_flag } = body;
    if (!submission_id || !part || !level) {
      return NextResponse.json({ error: "Missing submission_id, part, or level." }, { status: 400 });
    }

    const { data: submission } = await supabase
      .from("submissions")
      .select("student_id, achievement_id, achievements(cohort_id)")
      .eq("id", submission_id)
      .single();
    if (!submission) return NextResponse.json({ error: "Submission not found." }, { status: 404 });

    const cohortId = (submission.achievements as unknown as { cohort_id: string } | null)?.cohort_id;
    if (!cohortId) return NextResponse.json({ error: "Couldn't resolve the submission's cohort." }, { status: 500 });

    const { error } = await supabase.from("ratings").upsert(
      {
        cohort_id: cohortId,
        student_id: submission.student_id,
        submission_id,
        achievement_id: submission.achievement_id,
        part,
        criterion: criterion ?? null,
        level,
        help_given: help_given ?? null,
        example: example ?? null,
        next_day_flag: next_day_flag ?? null,
        observer: null,
        source: "submission",
      },
      { onConflict: "submission_id,part" }
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await recomputeRatingXP(supabase, submission_id, part);

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid type." }, { status: 400 });
}

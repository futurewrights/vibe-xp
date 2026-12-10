import { createServerClient } from "@/lib/supabase-server";
import { createAuthClient } from "@/lib/supabase-auth";
import { runValidator } from "@/lib/dispatch-validator";
import { applyTeamMultiplier } from "@/lib/team-xp";
import { rerankAchievement } from "@/lib/rank-bonus";
import { Achievement } from "@/lib/types";
import { calcTotalQuizXP, calcTotalFlatQuizXP, QuizQuestion, QuizAnswer } from "@/lib/quiz-xp";
import { calcCheckpointXP, CheckpointConfig, CheckpointProofData } from "@/lib/checkpoint-xp";
import { isBuildWithAI } from "@/lib/course-type";
import { firstImageUrl } from "@/lib/capstone";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const authClient = await createAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  }

  const { achievement_slug, proof_data, screenshot_url } = await request.json();

  if (!achievement_slug) {
    return NextResponse.json({ error: "Missing achievement_slug." }, { status: 400 });
  }

  const supabase = createServerClient();

  // Look up student and team
  const { data: student } = await supabase
    .from("students")
    .select("team_id, cohort_id")
    .eq("id", user.id)
    .single();

  if (!student) {
    return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
  }

  const { data: cohort } = await supabase
    .from("cohorts")
    .select("course_type, max_team_members, xp_enabled")
    .eq("id", student.cohort_id)
    .single();
  const buildWithAI = !!cohort && isBuildWithAI(cohort);

  if (!buildWithAI && !student?.team_id) {
    return NextResponse.json({ error: "You're not on a team yet." }, { status: 400 });
  }

  const teamId = buildWithAI ? null : student.team_id;

  // Team size at this moment — used for fairness multiplier (relative to the
  // cohort's configured max team size). Build with AI has no teams at all.
  const { count: memberCount } = buildWithAI
    ? { count: null }
    : await supabase
        .from("team_members")
        .select("*", { count: "exact", head: true })
        .eq("team_id", teamId as string);

  const maxTeamMembers = cohort?.max_team_members ?? 3;

  // Load achievement (per-cohort: scope to the student's cohort)
  const { data: achievement } = await supabase
    .from("achievements")
    .select("*")
    .eq("slug", achievement_slug)
    .eq("cohort_id", student.cohort_id)
    .eq("is_active", true)
    .single();

  if (!achievement) {
    return NextResponse.json({ error: "Achievement not found." }, { status: 404 });
  }

  // Check for existing submission by this student
  const { data: existing } = await supabase
    .from("submissions")
    .select("id, status, xp_awarded")
    .eq("student_id", user.id)
    .eq("achievement_id", achievement.id)
    .maybeSingle();

  if (existing && existing.status !== "rejected" && existing.status !== "retracted") {
    return NextResponse.json(
      { error: "You already submitted this one.", already_done: true },
      { status: 409 }
    );
  }

  // build_log: the Before was saved earlier (and can never be edited —
  // enforced by a DB trigger on build_log_befores) via a separate endpoint.
  // Copy it into proof_data here so the submission is self-contained and the
  // validator can stay a pure function (no DB access of its own).
  const mergedProofData = { ...(proof_data ?? {}) };
  if (achievement.proof_type === "build_log") {
    const { data: before } = await supabase
      .from("build_log_befores")
      .select("before")
      .eq("student_id", user.id)
      .eq("achievement_id", achievement.id)
      .maybeSingle();
    if (!before) {
      return NextResponse.json(
        { error: "Save your Before first — it has to lock in before you can submit After." },
        { status: 400 }
      );
    }
    mergedProofData.before = before.before;
  }

  // capstone: thumbnails elsewhere read submissions.screenshot_url, so surface
  // the first uploaded image there. Derived server-side so it can't drift from
  // what was actually uploaded.
  const effectiveScreenshotUrl =
    achievement.proof_type === "capstone"
      ? firstImageUrl(mergedProofData)
      : screenshot_url ?? null;

  // Run validator
  const validationResult = await runValidator(
    achievement as Achievement,
    mergedProofData,
    effectiveScreenshotUrl,
    teamId
  );

  // Determine status and XP
  const isInstructorFlag = achievement.proof_type === "instructor_flag";
  const isQuiz = achievement.proof_type === "quiz";
  // A capstone card can be configured to wait for approval, the same way
  // instructor_flag does. Unused today — every Day 2 card is auto-approved.
  const capstoneNeedsApproval =
    achievement.proof_type === "capstone" &&
    (achievement.proof_config as { requires_approval?: boolean })?.requires_approval === true;
  let status: string;
  let xpAwarded: number;
  // Auto-graded submissions are confirmed now; the rank bonus is assigned by
  // the re-rank pass below (by submitted_at). instructor_flag waits for approval.
  // Build with AI has no speed-rank bonus, so it never needs re-ranking.
  const isConfirmingNow =
    !buildWithAI && !isInstructorFlag && !capstoneNeedsApproval && validationResult.valid;

  if (isInstructorFlag) {
    status = "pending";
    xpAwarded = 0;
  } else if (validationResult.valid && capstoneNeedsApproval) {
    // Validated like any other capstone, but held for the instructor.
    status = "pending";
    xpAwarded = 0;
  } else if (validationResult.valid) {
    status = "auto_approved";
    let baseXp: number;
    if (isQuiz) {
      const config = achievement.proof_config as { questions: QuizQuestion[] };
      const answers = (proof_data?.answers ?? []) as QuizAnswer[];
      baseXp = buildWithAI
        ? calcTotalFlatQuizXP(config.questions ?? [], answers)
        : calcTotalQuizXP(config.questions ?? [], answers);
    } else if (achievement.proof_type === "checkpoint") {
      baseXp = calcCheckpointXP(
        mergedProofData as CheckpointProofData,
        achievement.proof_config as CheckpointConfig,
        effectiveScreenshotUrl
      );
    } else {
      baseXp = achievement.xp;
    }
    // Base only here; rerankAchievement adds the rank bonus (classic only).
    // Build with AI has no team multiplier either — base XP is the final XP.
    xpAwarded = buildWithAI ? baseXp : applyTeamMultiplier(baseXp, memberCount ?? 1, maxTeamMembers);
  } else {
    return NextResponse.json({ error: validationResult.reason }, { status: 422 });
  }

  // Belt and braces for cohorts that run without XP: whatever the achievement
  // row or a scoring function says, nothing writes a non-zero value here.
  if (cohort?.xp_enabled === false) xpAwarded = 0;

  // Insert or update (if resubmitting after rejection)
  const { error: insertError } = existing
    ? await supabase.from("submissions").update({
        student_id: user.id,
        proof_data: mergedProofData,
        screenshot_url: effectiveScreenshotUrl,
        status,
        xp_awarded: xpAwarded,
        submission_rank: null,
        bonus_xp: 0,
        reviewed_at: null,
      }).eq("id", existing.id)
    : await supabase.from("submissions").insert({
        team_id: teamId,
        student_id: user.id,
        achievement_id: achievement.id,
        proof_data: mergedProofData,
        screenshot_url: effectiveScreenshotUrl,
        status,
        xp_awarded: xpAwarded,
      });

  if (insertError) {
    if (insertError.code === "23505") {
      return NextResponse.json(
        { error: "You already submitted this one.", already_done: true },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  // Confirmed now → re-rank the achievement so the bonus reflects submit order.
  if (isConfirmingNow) {
    await rerankAchievement(supabase, achievement.id, student.cohort_id);
  }

  return NextResponse.json({
    ok: true,
    status,
    xp_awarded: xpAwarded,
    message:
      cohort?.xp_enabled === false
        ? "Submitted ✓"
        : xpAwarded > 0
        ? `Nice — +${xpAwarded} XP.`
        : "Submitted! Your instructor will review it.",
    newly_unlocked: [],
  });
}

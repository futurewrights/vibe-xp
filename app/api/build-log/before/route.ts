import { createServerClient } from "@/lib/supabase-server";
import { createAuthClient } from "@/lib/supabase-auth";
import { isBuildWithAI } from "@/lib/course-type";
import { NextRequest, NextResponse } from "next/server";

// GET ?achievement_slug=... — the student's own saved Before for this
// achievement, or null if they haven't saved one yet. Used by BuildLogForm to
// restore state across a reload (Before is write-once, so this is the only
// way the form knows it already happened).
export async function GET(request: NextRequest) {
  const authClient = await createAuthClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });

  const slug = request.nextUrl.searchParams.get("achievement_slug");
  if (!slug) return NextResponse.json({ error: "Missing achievement_slug." }, { status: 400 });

  const supabase = createServerClient();
  const { data: student } = await supabase
    .from("students")
    .select("cohort_id")
    .eq("id", user.id)
    .single();
  if (!student) return NextResponse.json({ error: "Student profile not found." }, { status: 404 });

  const { data: achievement } = await supabase
    .from("achievements")
    .select("id")
    .eq("slug", slug)
    .eq("cohort_id", student.cohort_id)
    .eq("is_active", true)
    .maybeSingle();
  if (!achievement) return NextResponse.json({ error: "Achievement not found." }, { status: 404 });

  const { data: before } = await supabase
    .from("build_log_befores")
    .select("before, saved_at")
    .eq("student_id", user.id)
    .eq("achievement_id", achievement.id)
    .maybeSingle();

  return NextResponse.json({ before: before?.before ?? null, saved_at: before?.saved_at ?? null });
}

// POST { achievement_slug, before } — save the student's Before. Can only
// ever happen once per (student, achievement): a second attempt is rejected
// here, and a DB trigger rejects any UPDATE as a hard backstop.
export async function POST(request: Request) {
  const authClient = await createAuthClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });

  const { achievement_slug, before } = await request.json();
  if (!achievement_slug || !before) {
    return NextResponse.json({ error: "Missing achievement_slug or before." }, { status: 400 });
  }

  const supabase = createServerClient();
  const { data: student } = await supabase
    .from("students")
    .select("cohort_id")
    .eq("id", user.id)
    .single();
  if (!student) return NextResponse.json({ error: "Student profile not found." }, { status: 404 });

  const { data: cohort } = await supabase
    .from("cohorts")
    .select("course_type")
    .eq("id", student.cohort_id)
    .maybeSingle();
  if (!cohort || !isBuildWithAI(cohort)) {
    return NextResponse.json({ error: "Build Logs are only for Build with AI cohorts." }, { status: 400 });
  }

  const { data: achievement } = await supabase
    .from("achievements")
    .select("id, proof_type, proof_config, is_unlocked")
    .eq("slug", achievement_slug)
    .eq("cohort_id", student.cohort_id)
    .eq("is_active", true)
    .maybeSingle();
  if (!achievement) return NextResponse.json({ error: "Achievement not found." }, { status: 404 });
  if (achievement.proof_type !== "build_log") {
    return NextResponse.json({ error: "This achievement isn't a Build Log." }, { status: 400 });
  }
  if (!achievement.is_unlocked) {
    return NextResponse.json({ error: "This activity isn't unlocked yet." }, { status: 400 });
  }

  const config = achievement.proof_config as {
    before_fields?: string[];
    idea_source_options?: string[];
  };
  const beforeFields = config.before_fields ?? ["change", "idea_source", "check_plan"];
  const ideaSourceOptions = config.idea_source_options ?? ["me", "ai", "both"];

  const values = before as Record<string, unknown>;
  const missing = beforeFields.filter((f) => !String(values[f] ?? "").trim());
  if (missing.length > 0) {
    return NextResponse.json({ error: `Fill in: ${missing.join(", ")}` }, { status: 400 });
  }
  if (beforeFields.includes("idea_source") && !ideaSourceOptions.includes(values.idea_source as string)) {
    return NextResponse.json({ error: "Pick whose idea it was: me, AI, or both." }, { status: 400 });
  }

  const { data: existing } = await supabase
    .from("build_log_befores")
    .select("id")
    .eq("student_id", user.id)
    .eq("achievement_id", achievement.id)
    .maybeSingle();
  if (existing) {
    return NextResponse.json(
      { error: "Before is already saved — it locked the moment you saved it." },
      { status: 409 }
    );
  }

  const { error } = await supabase.from("build_log_befores").insert({
    student_id: user.id,
    achievement_id: achievement.id,
    before: values,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({
    ok: true,
    message: "Before saved — it's locked in now. Go make the change, then come back for After.",
  });
}

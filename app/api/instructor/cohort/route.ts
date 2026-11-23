import { requireInstructor } from "@/lib/require-instructor";
import { createServerClient } from "@/lib/supabase-server";
import { INSTRUCTOR_COHORT_COOKIE, copyCohortContent } from "@/lib/cohort";
import { NextRequest, NextResponse } from "next/server";

const WORDS = [
  "NOVA", "ORBIT", "PIXEL", "QUEST", "SPARK", "TITAN", "VOLT", "ZENITH",
  "EMBER", "FLARE", "GLYPH", "HYPER", "LUMEN", "MOSAIC", "PRISM", "RALLY",
];

function generateJoinCode(): string {
  const word = WORDS[Math.floor(Math.random() * WORDS.length)];
  const digits = String(Math.floor(100 + Math.random() * 900));
  return `${word}-${digits}`;
}

// GET — list all cohorts (with counts + current session) + the selected id.
export async function GET() {
  await requireInstructor();
  const supabase = createServerClient();

  const { data: cohorts } = await supabase
    .from("cohorts")
    .select("id, name, join_code, active_session_id, chat_enabled, is_archived, course_type, created_at")
    .order("created_at", { ascending: true });

  const rows = await Promise.all(
    (cohorts ?? []).map(async (c) => {
      const [{ count: studentCount }, { count: teamCount }, { data: activeSessionRow }] = await Promise.all([
        supabase.from("students").select("*", { count: "exact", head: true }).eq("cohort_id", c.id),
        supabase.from("teams").select("*", { count: "exact", head: true }).eq("cohort_id", c.id),
        c.active_session_id
          ? supabase.from("sessions").select("title").eq("cohort_id", c.id).eq("session_number", c.active_session_id).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      return {
        ...c,
        studentCount: studentCount ?? 0,
        teamCount: teamCount ?? 0,
        activeSessionTitle: activeSessionRow?.title ?? null,
      };
    })
  );

  return NextResponse.json({ cohorts: rows });
}

// POST — { action: "create" | "switch" | "archive" | "unarchive" | "delete", ... }
export async function POST(req: NextRequest) {
  await requireInstructor();
  const body = await req.json();
  const { action } = body as { action?: string };
  const supabase = createServerClient();

  if (action === "switch") {
    const { cohort_id } = body as { cohort_id?: string };
    if (!cohort_id) return NextResponse.json({ error: "Missing cohort_id." }, { status: 400 });

    const { data: cohort } = await supabase
      .from("cohorts")
      .select("id, is_archived")
      .eq("id", cohort_id)
      .maybeSingle();
    if (!cohort || cohort.is_archived) {
      return NextResponse.json({ error: "Cohort not found." }, { status: 404 });
    }

    const res = NextResponse.json({ ok: true, cohort_id });
    res.cookies.set(INSTRUCTOR_COHORT_COOKIE, cohort_id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30, // 30 days — survives between class days
    });
    return res;
  }

  if (action === "create") {
    const { name, copy_from_cohort_id } = body as { name?: string; copy_from_cohort_id?: string };
    let { join_code } = body as { join_code?: string };
    const course_type = (body as { course_type?: string }).course_type === "build_with_ai" ? "build_with_ai" : "classic";
    if (!name?.trim()) return NextResponse.json({ error: "Cohort name is required." }, { status: 400 });

    if (copy_from_cohort_id) {
      const { data: source } = await supabase
        .from("cohorts")
        .select("course_type")
        .eq("id", copy_from_cohort_id)
        .maybeSingle();
      if (source && source.course_type !== course_type) {
        return NextResponse.json(
          { error: `Can't copy a ${source.course_type} cohort into a ${course_type} cohort — course types must match.` },
          { status: 400 }
        );
      }
    }

    // Auto-generate a unique code if none was typed; otherwise normalize theirs.
    if (join_code?.trim()) {
      join_code = join_code.trim().toUpperCase();
    } else {
      join_code = generateJoinCode();
      let attempts = 0;
      while (attempts < 10) {
        const { data: clash } = await supabase
          .from("cohorts").select("id").eq("join_code", join_code).maybeSingle();
        if (!clash) break;
        join_code = generateJoinCode();
        attempts++;
      }
    }

    const { data: created, error } = await supabase
      .from("cohorts")
      .insert({ name: name.trim(), join_code, course_type })
      .select("id, name, join_code, course_type")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ error: "That join code is already taken." }, { status: 400 });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Seed the new cohort's sessions + achievements from an existing cohort,
    // or — with nothing to copy from — start with exactly one default session.
    // Build with AI cohorts start genuinely empty (no fake session) — the
    // dashboard shows a friendly "no activities yet" state instead.
    if (copy_from_cohort_id) {
      try {
        await copyCohortContent(supabase, copy_from_cohort_id, created.id);
      } catch (e) {
        return NextResponse.json(
          { error: `Cohort created, but copying content failed: ${(e as Error).message}` },
          { status: 500 }
        );
      }
    } else if (course_type === "classic") {
      const { error: sessErr } = await supabase
        .from("sessions")
        .insert({ cohort_id: created.id, session_number: 1, title: "Session 1" });
      if (sessErr) {
        return NextResponse.json(
          { error: `Cohort created, but the default session failed: ${sessErr.message}` },
          { status: 500 }
        );
      }
      await supabase.from("cohorts").update({ active_session_id: 1 }).eq("id", created.id);
    }

    return NextResponse.json({ ok: true, cohort: created });
  }

  if (action === "copy") {
    const { cohort_id, source_cohort_id } = body as { cohort_id?: string; source_cohort_id?: string };
    if (!cohort_id || !source_cohort_id) {
      return NextResponse.json({ error: "Missing cohort_id or source_cohort_id." }, { status: 400 });
    }
    if (cohort_id === source_cohort_id) {
      return NextResponse.json({ error: "Can't copy a cohort onto itself." }, { status: 400 });
    }
    const [{ data: source }, { data: target }] = await Promise.all([
      supabase.from("cohorts").select("course_type").eq("id", source_cohort_id).maybeSingle(),
      supabase.from("cohorts").select("course_type").eq("id", cohort_id).maybeSingle(),
    ]);
    if (source && target && source.course_type !== target.course_type) {
      return NextResponse.json(
        { error: `Can't copy a ${source.course_type} cohort's content into a ${target.course_type} cohort — course types must match.` },
        { status: 400 }
      );
    }
    try {
      await copyCohortContent(supabase, source_cohort_id, cohort_id);
    } catch (e) {
      return NextResponse.json({ error: (e as Error).message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "archive" || action === "unarchive") {
    const { cohort_id } = body as { cohort_id?: string };
    if (!cohort_id) return NextResponse.json({ error: "Missing cohort_id." }, { status: 400 });
    const { error } = await supabase
      .from("cohorts")
      .update({ is_archived: action === "archive" })
      .eq("id", cohort_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "delete") {
    const { cohort_id } = body as { cohort_id?: string };
    if (!cohort_id) return NextResponse.json({ error: "Missing cohort_id." }, { status: 400 });

    // Only empty cohorts can be hard-deleted. Otherwise archive instead.
    const [{ count: studentCount }, { count: teamCount }] = await Promise.all([
      supabase.from("students").select("*", { count: "exact", head: true }).eq("cohort_id", cohort_id),
      supabase.from("teams").select("*", { count: "exact", head: true }).eq("cohort_id", cohort_id),
    ]);
    if ((studentCount ?? 0) > 0 || (teamCount ?? 0) > 0) {
      return NextResponse.json(
        { error: "This cohort still has students or teams. Archive it instead." },
        { status: 409 }
      );
    }

    // Remove the cohort's achievements and messages, then the cohort. (An
    // empty cohort has no teams, so no submissions reference these
    // achievements; broadcasts can still exist even with 0 students, so
    // instructor_messages needs its own cleanup.)
    await supabase.from("achievements").delete().eq("cohort_id", cohort_id);
    await supabase.from("instructor_messages").delete().eq("cohort_id", cohort_id);
    const { error } = await supabase.from("cohorts").delete().eq("id", cohort_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid action." }, { status: 400 });
}

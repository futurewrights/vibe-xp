import { requireInstructor } from "@/lib/require-instructor";
import { createServerClient } from "@/lib/supabase-server";
import { getInstructorCohort } from "@/lib/cohort";
import { getTeamXP } from "@/lib/team-xp";
import { isBuildWithAI } from "@/lib/course-type";
import { CheckpointConfig } from "@/lib/checkpoint-xp";
import { redirect } from "next/navigation";
import InstructorDashboard from "@/components/instructor/InstructorDashboard";

export default async function InstructorPage() {
  await requireInstructor();

  // No cohort selected for this browser → go pick one.
  const cohort = await getInstructorCohort();
  if (!cohort) redirect("/instructor/cohorts");

  const supabase = createServerClient();

  // Teams in THIS cohort.
  const { data: teamsRaw } = await supabase
    .from("teams")
    .select("id, name, emoji, code")
    .eq("cohort_id", cohort.id)
    .order("name");

  const cohortTeamIds = (teamsRaw ?? []).map((t) => t.id);

  // Achievement ids for THIS cohort's current session (for session XP).
  const sessionAchIds = cohort.active_session_id
    ? ((await supabase
        .from("achievements")
        .select("id")
        .eq("cohort_id", cohort.id)
        .eq("session_number", cohort.active_session_id)).data ?? []).map((a) => a.id)
    : [];

  // Pending + approved submissions, scoped to this cohort's teams.
  const submissionSelect = `
      id, team_id, student_id, proof_data, screenshot_url, submitted_at,
      teams(name),
      students(display_name),
      achievements(title, xp, proof_type, proof_config)
    `;

  const { data: pendingRaw } = cohortTeamIds.length
    ? await supabase
        .from("submissions")
        .select(submissionSelect)
        .eq("status", "pending")
        .in("team_id", cohortTeamIds)
        .order("submitted_at", { ascending: true })
    : { data: [] };

  const { data: approvedRaw } = cohortTeamIds.length
    ? await supabase
        .from("submissions")
        .select(submissionSelect)
        .in("status", ["approved", "auto_approved"])
        .in("team_id", cohortTeamIds)
        .order("submitted_at", { ascending: false })
    : { data: [] };

  type SubRow = NonNullable<typeof pendingRaw>[number];
  function mapSubmission(s: SubRow) {
    const ach = s.achievements as unknown as { title: string; xp: number; proof_type: string; proof_config: Record<string, unknown> } | null;
    return {
      id: s.id,
      team_id: s.team_id,
      team_name: (s.teams as unknown as { name: string } | null)?.name ?? "Unknown",
      student_name: (s.students as unknown as { display_name: string } | null)?.display_name ?? "Unknown",
      achievement_title: ach?.title ?? "Unknown",
      achievement_xp: ach?.xp ?? 0,
      proof_type: ach?.proof_type ?? "",
      proof_data: s.proof_data as Record<string, unknown>,
      proof_config: ach?.proof_config ?? {},
      screenshot_url: s.screenshot_url,
      submitted_at: s.submitted_at,
    };
  }

  const pending = (pendingRaw ?? []).map(mapSubmission);
  const approved = (approvedRaw ?? []).map(mapSubmission);

  const teams = await Promise.all(
    (teamsRaw ?? []).map(async (t) => {
      const { data: membersRaw } = await supabase
        .from("team_members")
        .select("student_id, students(display_name)")
        .eq("team_id", t.id);

      const members = (membersRaw ?? []).map((m) => ({
        id: m.student_id,
        name: (m.students as unknown as { display_name: string } | null)?.display_name ?? "Unknown",
      }));

      const { totalXp, levelInfo } = await getTeamXP(t.id, members.length);

      // Session XP: submissions tied to the cohort's current-session achievements.
      let sessionXp = 0;
      if (sessionAchIds.length > 0) {
        const { data: sessionSubs } = await supabase
          .from("submissions")
          .select("xp_awarded")
          .eq("team_id", t.id)
          .in("achievement_id", sessionAchIds)
          .in("status", ["auto_approved", "approved"]);
        sessionXp = (sessionSubs ?? []).reduce((sum, s) => sum + s.xp_awarded, 0);
      }

      return {
        id: t.id,
        name: t.name,
        emoji: t.emoji,
        code: t.code,
        members,
        totalXp,
        sessionXp,
        levelName: levelInfo.name,
      };
    })
  );

  // This cohort's own sessions (per-cohort now). is_active is derived from
  // the cohort's active_session_id, matched by session_number.
  const { data: sessionsRaw } = await supabase
    .from("sessions")
    .select("id, session_number, title")
    .eq("cohort_id", cohort.id)
    .order("session_number");

  const sessions = (sessionsRaw ?? []).map((s) => ({
    id: s.id,
    session_number: s.session_number,
    title: s.title,
    is_active: s.session_number === cohort.active_session_id,
  }));

  const activeSession = sessions.find((s) => s.is_active) ?? null;
  const chatEnabled = cohort.chat_enabled;

  // Students in this cohort without a team.
  const { data: teamlessRaw } = await supabase
    .from("students")
    .select("id, display_name")
    .eq("cohort_id", cohort.id)
    .is("team_id", null)
    .order("display_name");

  const teamlessStudents = (teamlessRaw ?? []).map((s) => ({ id: s.id, name: s.display_name }));

  // Every student in this cohort (any team status) — for the Messages tab's
  // per-student recipient list.
  const { data: cohortStudentsRaw } = await supabase
    .from("students")
    .select("id, display_name, teams(name)")
    .eq("cohort_id", cohort.id)
    .order("display_name");

  const cohortStudents = (cohortStudentsRaw ?? []).map((s) => ({
    id: s.id,
    name: s.display_name,
    team_name: (s.teams as unknown as { name: string } | null)?.name ?? null,
  }));

  // Achievements for the active session — per-cohort, is_unlocked on the row.
  const { data: achievementRows } = activeSession
    ? await supabase
        .from("achievements")
        .select("id, title, description, xp, is_secret, sort_order, block_number, is_unlocked, proof_type, proof_config, activity_code, activity_type, ai_use, group_code, group_title, ai_mode, criteria_tags")
        .eq("cohort_id", cohort.id)
        .eq("session_number", activeSession.session_number)
        .eq("is_active", true)
        .order("sort_order")
        .order("id")
    : { data: [] };

  const allAchievements = achievementRows ?? [];

  // Unlock preview uses non-secret achievements in order.
  const nonSecretList = allAchievements.filter((a) => !a.is_secret);
  const nextAchievement = nonSecretList.find((a) => !a.is_unlocked) ?? null;
  const unlockedList = nonSecretList.filter((a) => a.is_unlocked);
  const lastUnlockedAchievement = unlockedList[unlockedList.length - 1] ?? null;

  const sessionAchievements = allAchievements.map((a) => ({
    id: a.id,
    title: a.title,
    description: a.description ?? "",
    xp: a.xp,
    is_unlocked: a.is_unlocked,
    is_secret: a.is_secret,
    sort_order: a.sort_order ?? 0,
    block_number: a.block_number ?? 1,
    proof_type: a.proof_type,
    proof_config: (a.proof_config ?? {}) as Record<string, unknown>,
    activity_code: a.activity_code ?? null,
    activity_type: a.activity_type ?? null,
    ai_use: a.ai_use ?? null,
    group_code: a.group_code ?? null,
    group_title: a.group_title ?? null,
    ai_mode: a.ai_mode ?? null,
    criteria_tags: a.criteria_tags ?? null,
  }));

  // ── Build with AI: no teams, so submissions are scoped by the cohort's own
  // achievements rather than by team. Also builds the Review tab's rating
  // queue and the Students tab's per-student evidence.
  const buildWithAI = isBuildWithAI(cohort);
  const bwaiPendingApprovals: {
    id: string;
    student_name: string;
    achievement_title: string;
    achievement_xp: number;
    activity_code?: string | null;
    criteria_tags?: number[] | null;
    proof_type: string;
    proof_data: Record<string, unknown>;
    proof_config: Record<string, unknown>;
    screenshot_url: string | null;
    submitted_at: string;
  }[] = [];
  const bwaiRatingQueue: {
    submission_id: string;
    student_id: string;
    student_name: string;
    achievement_title: string;
    activity_code?: string | null;
    criteria_tags?: number[] | null;
    part: string;
    part_label: string;
    evidence: Record<string, unknown>;
    screenshot_url: string | null;
    existing_rating: { level: string; help_given: string | null; example: string | null } | null;
  }[] = [];
  let bwaiRatingsRaw: {
    id: string;
    student_id: string;
    submission_id: string | null;
    part: string | null;
    criterion: number | null;
    level: string;
    help_given: string | null;
    example: string | null;
    next_day_flag: string | null;
    created_at: string;
  }[] = [];
  type StudentEvidence = {
    id: string;
    name: string;
    doneCount: number;
    totalCount: number;
    buildLogMatch: { matched: number; partly: number; didnt_match: number };
    ideaSource: { me: number; ai: number; both: number };
    quizScores: { title: string; xp: number }[];
    catchesCount: number;
    ratingsByCriterion: Record<number, number>;
    latestNextDayFlag: string | null;
  };
  const bwaiStudentsEvidence: StudentEvidence[] = [];
  const bwaiAllPending: {
    id: string;
    student_name: string;
    achievement_title: string;
    achievement_xp: number;
    activity_code?: string | null;
    criteria_tags?: number[] | null;
    proof_type: string;
    proof_data: Record<string, unknown>;
    proof_config: Record<string, unknown>;
    screenshot_url: string | null;
    submitted_at: string;
  }[] = [];
  const bwaiAllApproved: typeof bwaiAllPending = [];

  if (buildWithAI) {
    const { data: cohortAchRows } = await supabase
      .from("achievements")
      .select("id, title, xp, proof_type, proof_config, activity_type, activity_code, criteria_tags")
      .eq("cohort_id", cohort.id);
    const achById = new Map((cohortAchRows ?? []).map((a) => [a.id, a]));
    const achIds = (cohortAchRows ?? []).map((a) => a.id);

    const { data: bwaiSubsRaw } = achIds.length
      ? await supabase
          .from("submissions")
          .select("id, student_id, achievement_id, proof_data, screenshot_url, status, submitted_at, students(display_name)")
          .in("achievement_id", achIds)
          .in("status", ["pending", "auto_approved", "approved"])
          .order("submitted_at", { ascending: true })
      : { data: [] };

    const { data: ratingsRaw } = await supabase.from("ratings").select("*").eq("cohort_id", cohort.id);
    bwaiRatingsRaw = ratingsRaw ?? [];
    const ratingByKey = new Map(
      bwaiRatingsRaw.filter((r) => r.submission_id).map((r) => [`${r.submission_id}:${r.part}`, r])
    );

    for (const s of bwaiSubsRaw ?? []) {
      const ach = achById.get(s.achievement_id);
      if (!ach) continue;
      const studentName = (s.students as unknown as { display_name: string } | null)?.display_name ?? "Unknown";

      const allShaped = {
        id: s.id,
        student_name: studentName,
        achievement_title: ach.title,
        achievement_xp: ach.xp,
        activity_code: ach.activity_code,
        criteria_tags: ach.criteria_tags,
        proof_type: ach.proof_type,
        proof_data: s.proof_data as Record<string, unknown>,
        proof_config: (ach.proof_config ?? {}) as Record<string, unknown>,
        screenshot_url: s.screenshot_url,
        submitted_at: s.submitted_at,
      };
      if (s.status === "pending") {
        bwaiAllPending.push(allShaped);
      } else {
        bwaiAllApproved.push(allShaped);
      }

      if (s.status === "pending") {
        bwaiPendingApprovals.push({
          id: s.id,
          student_name: studentName,
          achievement_title: ach.title,
          achievement_xp: ach.xp,
          activity_code: ach.activity_code,
          criteria_tags: ach.criteria_tags,
          proof_type: ach.proof_type,
          proof_data: s.proof_data as Record<string, unknown>,
          proof_config: (ach.proof_config ?? {}) as Record<string, unknown>,
          screenshot_url: s.screenshot_url,
          submitted_at: s.submitted_at,
        });
        continue;
      }

      if (ach.proof_type === "build_log") {
        const config = ach.proof_config as { explain?: unknown };
        if (config.explain) {
          const existing = ratingByKey.get(`${s.id}:explain`);
          bwaiRatingQueue.push({
            submission_id: s.id,
            student_id: s.student_id,
            student_name: studentName,
            achievement_title: ach.title,
            activity_code: ach.activity_code,
            criteria_tags: ach.criteria_tags,
            part: "explain",
            part_label: "Explain",
            evidence: s.proof_data as Record<string, unknown>,
            screenshot_url: s.screenshot_url,
            existing_rating: existing
              ? { level: existing.level, help_given: existing.help_given, example: existing.example }
              : null,
          });
        }
      } else if (ach.proof_type === "checkpoint") {
        const config = ach.proof_config as unknown as CheckpointConfig;
        const parts: { part: string; label: string }[] = [];
        if (config.show) parts.push({ part: "show", label: "Show" });
        (config.explain?.questions ?? []).forEach((_, i) => parts.push({ part: `explain_${i + 1}`, label: `Explain ${i + 1}` }));
        if (config.change) parts.push({ part: "change", label: "Change" });

        for (const p of parts) {
          const existing = ratingByKey.get(`${s.id}:${p.part}`);
          bwaiRatingQueue.push({
            submission_id: s.id,
            student_id: s.student_id,
            student_name: studentName,
            achievement_title: ach.title,
            activity_code: ach.activity_code,
            criteria_tags: ach.criteria_tags,
            part: p.part,
            part_label: p.label,
            evidence: s.proof_data as Record<string, unknown>,
            screenshot_url: s.screenshot_url,
            existing_rating: existing
              ? { level: existing.level, help_given: existing.help_given, example: existing.example }
              : null,
          });
        }
      }
    }

    bwaiAllApproved.sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));

    // Students tab: evidence for the cohort's active session only.
    const sessionSubs = (bwaiSubsRaw ?? []).filter((s) => sessionAchIds.includes(s.achievement_id));
    const ratingsByStudent = new Map<string, typeof bwaiRatingsRaw>();
    for (const r of bwaiRatingsRaw) {
      const arr = ratingsByStudent.get(r.student_id) ?? [];
      arr.push(r);
      ratingsByStudent.set(r.student_id, arr);
    }

    for (const student of cohortStudents) {
      const subs = sessionSubs.filter((s) => s.student_id === student.id);
      const confirmed = subs.filter((s) => s.status === "auto_approved" || s.status === "approved");
      const doneCount = confirmed.length;
      const totalCount = sessionAchIds.length;

      const buildLogMatch = { matched: 0, partly: 0, didnt_match: 0 };
      const ideaSource = { me: 0, ai: 0, both: 0 };
      const quizScores: { title: string; xp: number }[] = [];
      let catchesCount = 0;

      for (const s of confirmed) {
        const ach = achById.get(s.achievement_id);
        if (!ach) continue;
        const pd = s.proof_data as Record<string, unknown>;
        if (ach.proof_type === "build_log") {
          const after = pd.after as { result?: string } | undefined;
          const before = pd.before as { idea_source?: string } | undefined;
          if (after?.result === "matched") buildLogMatch.matched++;
          else if (after?.result === "partly") buildLogMatch.partly++;
          else if (after?.result === "didnt_match") buildLogMatch.didnt_match++;
          if (before?.idea_source === "me") ideaSource.me++;
          else if (before?.idea_source === "ai") ideaSource.ai++;
          else if (before?.idea_source === "both") ideaSource.both++;
        } else if (ach.proof_type === "quiz") {
          // xp_awarded isn't on this row's shape here, so look it up directly.
          quizScores.push({ title: ach.title, xp: ach.xp });
        }
        if (ach.activity_type === "catch") catchesCount++;
      }

      const studentRatings = ratingsByStudent.get(student.id) ?? [];
      const ratingsByCriterion: Record<number, number> = {};
      for (const r of studentRatings) {
        if (r.criterion) ratingsByCriterion[r.criterion] = (ratingsByCriterion[r.criterion] ?? 0) + 1;
      }
      const latestNextDayFlag =
        [...studentRatings]
          .filter((r) => r.next_day_flag)
          .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.next_day_flag ?? null;

      bwaiStudentsEvidence.push({
        id: student.id,
        name: student.name,
        doneCount,
        totalCount,
        buildLogMatch,
        ideaSource,
        quizScores,
        catchesCount,
        ratingsByCriterion,
        latestNextDayFlag,
      });
    }
  }

  return (
    <InstructorDashboard
      pending={pending}
      approved={approved}
      teams={teams}
      teamlessStudents={teamlessStudents}
      cohortStudents={cohortStudents}
      sessions={sessions}
      activeSession={activeSession}
      nextAchievement={nextAchievement ? { id: nextAchievement.id, title: nextAchievement.title } : null}
      lastUnlockedAchievement={lastUnlockedAchievement ? { id: lastUnlockedAchievement.id, title: lastUnlockedAchievement.title } : null}
      sessionAchievements={sessionAchievements}
      chatEnabled={chatEnabled}
      cohort={{
        id: cohort.id,
        name: cohort.name,
        join_code: cohort.join_code,
        max_teams: cohort.max_teams ?? 5,
        max_team_members: cohort.max_team_members ?? 3,
        course_type: cohort.course_type,
        xp_enabled: cohort.xp_enabled !== false,
      }}
      bwaiPendingApprovals={bwaiPendingApprovals}
      bwaiRatingQueue={bwaiRatingQueue}
      bwaiStudentsEvidence={bwaiStudentsEvidence}
      bwaiAllPending={bwaiAllPending}
      bwaiAllApproved={bwaiAllApproved}
    />
  );
}

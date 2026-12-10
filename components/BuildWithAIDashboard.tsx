import { createServerClient } from "@/lib/supabase-server";
import { getStudentXP } from "@/lib/student-xp";
import Link from "next/link";
import DarkBackground from "@/components/DarkBackground";
import DashboardScrollManager from "@/components/DashboardScrollManager";
import PendingPoller from "@/components/PendingPoller";
import UnlockPoller from "@/components/UnlockPoller";
import BonusToaster from "@/components/BonusToaster";
import InstructorChat from "@/components/InstructorChat";

// "Design - Evaluate alternative solutions" → "Evaluate alternative solutions".
// Only used when rows sit under a group header, which already names the stage.
function stripStagePrefix(title: string): string {
  const i = title.indexOf(" - ");
  return i === -1 ? title : title.slice(i + 3);
}

const LEVEL_GRADIENTS: Record<string, string> = {
  "Builder":          "from-slate-400 to-slate-500",
  "Creator":          "from-blue-400 to-cyan-500",
  "Inventor":         "from-violet-500 to-purple-600",
  "Engineer":         "from-indigo-500 to-blue-600",
  "Architect":        "from-emerald-500 to-teal-600",
  "Founder":          "from-orange-400 to-rose-500",
  "AI Master Builder":"from-yellow-400 to-orange-500",
};

export default async function BuildWithAIDashboard({ studentId }: { studentId: string }) {
  const supabase = createServerClient();

  const { data: student } = await supabase
    .from("students")
    .select("id, display_name, cohort_id")
    .eq("id", studentId)
    .single();

  const { data: cohort } = await supabase
    .from("cohorts")
    .select("id, name, join_code, active_session_id, chat_enabled, xp_enabled")
    .eq("id", student!.cohort_id)
    .maybeSingle();

  const xpEnabled = cohort?.xp_enabled !== false;

  const { data: session } = cohort?.active_session_id
    ? await supabase
        .from("sessions")
        .select("session_number, title")
        .eq("cohort_id", cohort.id)
        .eq("session_number", cohort.active_session_id)
        .maybeSingle()
    : { data: null };

  const { data: achievements } = cohort && session
    ? await supabase
        .from("achievements")
        .select("*")
        .eq("cohort_id", cohort.id)
        .eq("session_number", session.session_number)
        .eq("is_secret", false)
        .eq("is_active", true)
        .order("sort_order")
        .order("id")
    : { data: [] };

  const achievementIds = (achievements ?? []).map((a) => a.id);
  const { data: mySubs } = achievementIds.length
    ? await supabase
        .from("submissions")
        .select("achievement_id, status, xp_awarded")
        .eq("student_id", studentId)
        .in("achievement_id", achievementIds)
    : { data: [] };

  const mySubsMap = new Map((mySubs ?? []).map((s) => [s.achievement_id, s]));
  const hasPending = (mySubs ?? []).some((s) => s.status === "pending");

  const { totalXp, levelInfo } = await getStudentXP(studentId);
  const xpInCurrentLevel = totalXp - levelInfo.currentThreshold;
  const xpNeededForLevel = levelInfo.nextThreshold
    ? levelInfo.nextThreshold - levelInfo.currentThreshold
    : 1;
  const progress = levelInfo.nextThreshold
    ? Math.min(100, Math.round((xpInCurrentLevel / xpNeededForLevel) * 100))
    : 100;
  const levelGradient = LEVEL_GRADIENTS[levelInfo.name] ?? "from-indigo-500 to-violet-600";

  const unlockedAchievements = (achievements ?? []).filter((a) => a.is_unlocked);
  const doneCount = unlockedAchievements.filter((a) => {
    const s = mySubsMap.get(a.id);
    return s?.status === "auto_approved" || s?.status === "approved";
  }).length;

  // Used instead of the XP bar when this cohort runs without XP.
  const activitiesLeft = Math.max(0, unlockedAchievements.length - doneCount);
  const todayProgress = unlockedAchievements.length
    ? Math.round((doneCount / unlockedAchievements.length) * 100)
    : 0;

  return (
    <>
      <DashboardScrollManager />
      {/* No XP in this cohort means no bonus to announce. */}
      {xpEnabled && <BonusToaster />}

      <main
        className="min-h-screen text-slate-900 px-4 py-10 relative overflow-x-hidden"
        style={{ background: "linear-gradient(135deg, #1e1b4b 0%, #2e1065 40%, #1e3a8a 100%)" }}
      >
        <DarkBackground />
        {hasPending && <PendingPoller />}
        <UnlockPoller />

        <div className="relative z-10 max-w-2xl mx-auto flex flex-col gap-5">
          {/* ── Top bar ── */}
          <div className="animate-fade-up flex items-center justify-between relative z-10">
            <div>
              <p className="text-xs text-indigo-200/70 font-medium uppercase tracking-widest">Logged in as</p>
              <p className="text-2xl font-extrabold text-white leading-tight">{student?.display_name}</p>
            </div>
            <div className="flex items-center gap-2">
              {xpEnabled && (
                <Link
                  href={cohort?.join_code ? `/leaderboard/${cohort.join_code}` : "/leaderboard"}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/20 text-white/70 text-sm font-semibold hover:border-white/40 hover:text-white transition-all duration-200"
                  style={{ background: "rgba(255,255,255,0.08)" }}
                >
                  🏆 Leaderboard
                </Link>
              )}
              <Link
                href="/dashboard/submissions"
                className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/20 text-white/70 text-sm font-semibold hover:border-white/40 hover:text-white transition-all duration-200"
                style={{ background: "rgba(255,255,255,0.08)" }}
              >
                📋 Submissions
              </Link>
              <a
                href="/logout"
                className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/20 text-white/70 text-sm font-semibold hover:border-white/40 hover:text-white transition-all duration-200"
                style={{ background: "rgba(255,255,255,0.08)" }}
              >
                Log out
              </a>
            </div>
          </div>

          {/* ── Hero student card — glass ── */}
          <div
            className="animate-fade-up rounded-3xl overflow-hidden shadow-2xl border border-white/25"
            style={{ background: "rgba(255,255,255,0.15)", backdropFilter: "blur(20px)" }}
          >
            <div className="px-6 pt-6 pb-5">
              <div className="flex items-start justify-between mb-5">
                <div>
                  <h1 className="text-2xl font-extrabold text-white leading-tight">{student?.display_name}</h1>
                  {cohort?.name && <p className="text-white/40 text-xs mt-0.5">Class: {cohort.name}</p>}
                </div>
                {xpEnabled && (
                  <div className="text-right">
                    <p className="text-4xl font-black text-white tabular-nums">{totalXp}</p>
                    <p className="text-white/60 text-xs font-semibold uppercase tracking-wide">XP</p>
                  </div>
                )}
              </div>

              {xpEnabled ? (
                levelInfo.nextThreshold && (
                  <div>
                    <div className="flex justify-between text-xs text-white/60 mb-1.5">
                      <span className="font-semibold text-white/80">{levelInfo.name}</span>
                      <span>{levelInfo.xpToNext} XP to next level</span>
                    </div>
                    <div className="h-3 bg-white/15 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full animate-xp-fill"
                        style={{
                          width: `${progress}%`,
                          background: "linear-gradient(to right, #a5b4fc, #e879f9)",
                          boxShadow: "0 0 12px rgba(167,139,250,0.7)",
                        }}
                      />
                    </div>
                  </div>
                )
              ) : (
                // No XP in this cohort — progress through today's activities
                // stands in for the level bar.
                <div>
                  <div className="flex justify-between text-xs text-white/60 mb-1.5">
                    <span className="font-semibold text-white/80">Today&apos;s progress</span>
                    <span>
                      {activitiesLeft === 0
                        ? "All done for today 🎉"
                        : `${activitiesLeft} ${activitiesLeft === 1 ? "activity" : "activities"} left today`}
                    </span>
                  </div>
                  <div className="h-3 bg-white/15 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full animate-xp-fill"
                      style={{
                        width: `${todayProgress}%`,
                        background: "linear-gradient(to right, #a5b4fc, #e879f9)",
                        boxShadow: "0 0 12px rgba(167,139,250,0.7)",
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div
              className="px-6 py-3 flex items-center justify-between border-t border-white/10"
              style={{ background: "rgba(255,255,255,0.08)" }}
            >
              {xpEnabled ? (
                <span className={`text-xs font-bold px-3 py-1 rounded-full text-white bg-gradient-to-r ${levelGradient}`}>
                  Level {levelInfo.level} · {levelInfo.name}
                </span>
              ) : (
                <span className="text-xs font-bold px-3 py-1 rounded-full text-white bg-white/15">
                  Day {session?.session_number ?? "—"}
                </span>
              )}
              <span className="text-xs text-white/50 font-medium">
                {unlockedAchievements.length === 0 ? "🔒 locked" : `${doneCount} / ${unlockedAchievements.length} done`}
              </span>
            </div>
          </div>

          {/* ── Session banner ── */}
          {session && (
            <div
              className="animate-fade-up rounded-2xl px-5 py-3 flex items-center gap-3 border border-indigo-400/30"
              style={{ animationDelay: "0.05s", background: "rgba(30,27,75,0.75)" }}
            >
              <span className="text-lg">📅</span>
              <p className="text-white text-sm font-semibold">
                Day {session.session_number} — {session.title}
              </p>
            </div>
          )}

          {/* ── Activities, or a friendly empty state ── */}
          {!session || (achievements ?? []).length === 0 ? (
            <div
              className="animate-fade-up rounded-2xl px-5 py-8 text-center border border-indigo-400/20"
              style={{ background: "rgba(15,13,40,0.85)" }}
            >
              <p className="text-white/50 text-sm">No activities yet — check back once your instructor adds today&apos;s session.</p>
            </div>
          ) : (
            (() => {
              const allAchs = achievements ?? [];

              // Cohorts whose activities carry a group_code (e.g. P1 "Define
              // the problem") group by that instead of block_number. Everything
              // else keeps the original "Block N" grouping untouched.
              const grouped = allAchs.some((a) => a.group_code);

              const groupMap = new Map<string, typeof allAchs>();
              for (const a of allAchs) {
                const key = grouped ? a.group_code ?? "—" : String(a.block_number);
                if (!groupMap.has(key)) groupMap.set(key, []);
                groupMap.get(key)!.push(a);
              }

              const blocks = Array.from(groupMap.entries())
                .map(([key, items]) => {
                  const sorted = [...items].sort((a, b) =>
                    a.sort_order === 0 ? 1 : b.sort_order === 0 ? -1 : a.sort_order - b.sort_order
                  );
                  return {
                    key,
                    items: sorted,
                    // Groups run in the order their first activity does.
                    rank: Math.min(...items.map((a) => a.sort_order ?? 0)),
                    code: grouped ? sorted[0]?.group_code ?? null : null,
                    title: grouped ? sorted[0]?.group_title ?? "" : `Block ${key}`,
                  };
                })
                .sort((a, b) => (grouped ? a.rank - b.rank : Number(a.key) - Number(b.key)));

              let globalIdx = 0;

              return (
                <div className="animate-fade-up flex flex-col gap-4" style={{ animationDelay: "0.1s" }}>
                  {blocks.map(({ key, items, code, title }) => {
                    const groupDone = items.filter((a) => {
                      if (!a.is_unlocked) return false;
                      const s = mySubsMap.get(a.id);
                      return s?.status === "auto_approved" || s?.status === "approved";
                    }).length;

                    return (
                    <div
                      key={key}
                      className="rounded-2xl border border-indigo-400/20 overflow-hidden"
                      style={{ background: "rgba(15,13,40,0.85)" }}
                    >
                      <div className="px-4 pt-4 pb-2 border-b border-white/5 flex items-center gap-2">
                        {code && (
                          <span className="text-xs font-bold text-indigo-200 bg-indigo-500/25 border border-indigo-400/30 px-2 py-0.5 rounded-md shrink-0">
                            {code}
                          </span>
                        )}
                        <h2 className="text-xs font-bold text-white/30 uppercase tracking-widest flex-1 min-w-0 truncate">
                          {title}
                        </h2>
                        <span className="text-xs text-white/30 font-medium tabular-nums shrink-0">
                          {groupDone} / {items.length}
                        </span>
                      </div>
                      <div className="flex flex-col divide-y divide-white/15">
                        {items.map((achievement) => {
                          const i = globalIdx++;
                          const isLocked = !achievement.is_unlocked;
                          const mySub = isLocked ? undefined : mySubsMap.get(achievement.id);
                          const isApproved = mySub?.status === "auto_approved" || mySub?.status === "approved";
                          const isPending = mySub?.status === "pending";

                          const card = (
                            <div
                              style={{
                                animationDelay: `${0.12 + i * 0.03}s`,
                                background: isApproved
                                  ? "rgba(20,40,20,0.3)"
                                  : isPending
                                  ? "rgba(46,28,15,0.5)"
                                  : "transparent",
                              }}
                              className={`animate-fade-up flex items-center justify-between px-4 py-5 transition-all duration-200 ${
                                isLocked
                                  ? "opacity-35 select-none"
                                  : isApproved
                                  ? ""
                                  : isPending
                                  ? ""
                                  : "group hover:bg-indigo-500/10 cursor-pointer"
                              }`}
                            >
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  {isLocked && <span className="text-xs">🔒</span>}
                                  {achievement.activity_code && (
                                    <span className="text-xs font-mono text-white/30 shrink-0">{achievement.activity_code}</span>
                                  )}
                                  <p className={`text-sm font-semibold truncate ${isApproved ? "text-white/40 line-through" : isLocked ? "text-white/40" : "text-white"}`}>
                                    {grouped ? stripStagePrefix(achievement.title) : achievement.title}
                                  </p>
                                </div>
                                {!isLocked && <p className="text-xs text-white/40 mt-0.5 truncate">{achievement.description}</p>}
                              </div>

                              <div className="ml-3 shrink-0 text-right">
                                {isLocked ? (
                                  // Locked rows show the 🔒 next to the title and nothing here.
                                  xpEnabled ? <span className="text-white/20 text-xs">+{achievement.xp} XP</span> : null
                                ) : isApproved ? (
                                  <span className="inline-flex items-center gap-1 bg-green-500/20 text-green-300 border border-green-500/30 text-xs font-bold px-2.5 py-1 rounded-full">
                                    {xpEnabled ? `✓ +${achievement.xp} XP` : "✓ Submitted"}
                                  </span>
                                ) : isPending ? (
                                  <span className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-semibold">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                                    Pending
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center bg-indigo-500/25 border border-indigo-400/30 text-indigo-200 text-xs font-bold px-2.5 py-1 rounded-full group-hover:bg-indigo-500 group-hover:text-white group-hover:border-indigo-500 transition-all">
                                    {xpEnabled ? `+${achievement.xp} XP` : "Open ›"}
                                  </span>
                                )}
                              </div>
                            </div>
                          );

                          return isLocked ? (
                            <div key={achievement.id}>{card}</div>
                          ) : (
                            <Link key={achievement.id} href={`/dashboard/achievement/${achievement.slug}`} prefetch={false}>
                              {card}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                    );
                  })}
                </div>
              );
            })()
          )}

          {/* ── Footer ── */}
          <div className="pb-6">
            <Link
              href="/"
              className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/20 text-white/70 text-sm font-semibold hover:border-white/40 hover:text-white transition-all duration-200 w-fit"
              style={{ background: "rgba(255,255,255,0.08)" }}
            >
              ← Home
            </Link>
          </div>
        </div>
        {cohort?.chat_enabled !== false && (
          <div className="hidden xl:block fixed right-6 bottom-6" style={{ zIndex: 20 }}>
            <InstructorChat />
          </div>
        )}
      </main>
    </>
  );
}

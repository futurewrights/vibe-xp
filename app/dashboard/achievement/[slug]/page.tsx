import { requireAuth } from "@/lib/require-auth";
import { createServerClient } from "@/lib/supabase-server";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import ScreenshotForm from "@/components/proof-forms/ScreenshotForm";
import UrlForm from "@/components/proof-forms/UrlForm";
import TextForm from "@/components/proof-forms/TextForm";
import ChecklistForm from "@/components/proof-forms/ChecklistForm";
import FieldsForm from "@/components/proof-forms/FieldsForm";
import CompositeForm from "@/components/proof-forms/CompositeForm";
import QuizForm from "@/components/proof-forms/QuizForm";
import BuildLogForm from "@/components/proof-forms/BuildLogForm";
import CheckpointForm from "@/components/proof-forms/CheckpointForm";
import CapstoneForm from "@/components/proof-forms/CapstoneForm";
import { CheckpointConfig } from "@/lib/checkpoint-xp";
import { CapstoneConfig, AI_MODE_LABELS, AI_MODE_CLASSES, aiModeTag } from "@/lib/capstone";
import { AiMode } from "@/lib/types";
import PendingPoller from "@/components/PendingPoller";
import DarkBackground from "@/components/DarkBackground";
import BonusToaster from "@/components/BonusToaster";
import { QuizQuestion } from "@/lib/quiz-xp";
import { isBuildWithAI } from "@/lib/course-type";

export default async function AchievementPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await requireAuth();
  const supabase = createServerClient();

  const { data: student } = await supabase
    .from("students")
    .select("team_id, cohort_id")
    .eq("id", user.id)
    .single();

  if (!student) redirect("/login");

  const { data: cohort } = student?.cohort_id
    ? await supabase
        .from("cohorts")
        .select("course_type, xp_enabled")
        .eq("id", student.cohort_id)
        .maybeSingle()
    : { data: null };
  const buildWithAI = !!cohort && isBuildWithAI(cohort);
  const xpEnabled = cohort?.xp_enabled !== false;

  if (!buildWithAI && !student?.team_id) redirect("/team-setup");

  const { count: memberCount } = buildWithAI
    ? { count: null }
    : await supabase
        .from("team_members")
        .select("*", { count: "exact", head: true })
        .eq("team_id", student.team_id as string);

  // Achievements are per-cohort: scope the lookup to the student's cohort.
  const { data: achievement } = await supabase
    .from("achievements")
    .select("*")
    .eq("slug", slug)
    .eq("cohort_id", student.cohort_id)
    .eq("is_active", true)
    .maybeSingle();

  if (!achievement) notFound();

  if (!achievement.is_unlocked) redirect("/dashboard");

  const { data: submission } = await supabase
    .from("submissions")
    .select("*")
    .eq("student_id", user.id)
    .eq("achievement_id", achievement.id)
    .maybeSingle();

  const { data: teamSubs } = buildWithAI
    ? { data: [] }
    : await supabase
        .from("submissions")
        .select("student_id")
        .eq("team_id", student.team_id as string)
        .eq("achievement_id", achievement.id)
        .in("status", ["auto_approved", "approved"]);

  const teamDoneCount = (teamSubs ?? []).length;

  const config = achievement.proof_config as Record<string, unknown>;

  function renderForm() {
    switch (achievement.proof_type) {
      case "screenshot":
        return <ScreenshotForm achievementSlug={slug} />;
      case "url":
        return <UrlForm achievementSlug={slug} />;
      case "text":
        return <TextForm achievementSlug={slug} minWords={(config.min_words as number) ?? 0} />;
      case "checklist":
        return <ChecklistForm achievementSlug={slug} items={(config.items as string[]) ?? []} />;
      case "fields":
        return <FieldsForm achievementSlug={slug} fields={(config.fields as string[]) ?? []} />;
      case "composite":
        return (
          <CompositeForm
            achievementSlug={slug}
            require={(config.require as string[]) ?? []}
            items={(config.items as string[]) ?? []}
            fields={(config.fields as string[]) ?? []}
          />
        );
      case "quiz":
        return (
          <QuizForm
            achievementSlug={slug}
            questions={(config.questions as QuizQuestion[]) ?? []}
            flatScoring={buildWithAI}
          />
        );
      case "build_log":
        return <BuildLogForm achievementSlug={slug} config={config} />;
      case "checkpoint":
        return <CheckpointForm achievementSlug={slug} config={config as unknown as CheckpointConfig} />;
      case "capstone":
        return <CapstoneForm achievementSlug={slug} config={config as unknown as CapstoneConfig} />;
      case "instructor_flag": {
        const formType = (config.form_type as string) ?? "screenshot";
        switch (formType) {
          case "text":
            return <TextForm achievementSlug={slug} minWords={(config.min_words as number) ?? 0} />;
          case "checklist":
            return <ChecklistForm achievementSlug={slug} items={(config.items as string[]) ?? []} />;
          case "fields":
            return <FieldsForm achievementSlug={slug} fields={(config.fields as string[]) ?? []} />;
          case "url":
            return <UrlForm achievementSlug={slug} />;
          case "composite":
            return (
              <CompositeForm
                achievementSlug={slug}
                require={(config.require as string[]) ?? []}
                items={(config.items as string[]) ?? []}
                fields={(config.fields as string[]) ?? []}
              />
            );
          default:
            return <ScreenshotForm achievementSlug={slug} />;
        }
      }
      default:
        return <p className="text-white/50 text-sm">Unknown proof type.</p>;
    }
  }

  const submitted = submission?.status === "auto_approved" || submission?.status === "approved";
  const isPending = submission?.status === "pending";

  // ── Capstone cards get their own wider, two-column layout ──
  if (achievement.proof_type === "capstone") {
    const capstoneConfig = config as unknown as CapstoneConfig;
    const aiMode = achievement.ai_mode as AiMode | null;

    return (
      <main
        className="min-h-screen px-4 py-10 relative overflow-x-hidden"
        style={{ background: "linear-gradient(135deg, #1e1b4b 0%, #2e1065 40%, #1e3a8a 100%)" }}
      >
        <DarkBackground />
        {xpEnabled && <BonusToaster />}

        <div className="relative z-10 max-w-5xl mx-auto">
          <Link
            href="/dashboard"
            className="text-white/50 text-sm hover:text-white/80 mb-8 inline-flex items-center gap-1"
          >
            ← Back to dashboard
          </Link>

          <div className="lg:grid lg:grid-cols-[280px_1fr] lg:gap-x-6">
            {/* ── Header (right column at lg) ── */}
            <div className="lg:col-start-2 lg:row-start-1 mb-6">
              <div className="flex items-center gap-2 mb-3 flex-wrap">
                {achievement.group_code && (
                  <span className="text-xs font-semibold bg-indigo-500/25 text-indigo-100 border border-indigo-400/35 px-3 py-1.5 rounded-full">
                    {achievement.group_code}
                    {achievement.group_title ? ` · ${achievement.group_title}` : ""}
                  </span>
                )}
                {aiMode && (
                  <span
                    className={`text-xs font-semibold border px-3 py-1.5 rounded-full ${AI_MODE_CLASSES[aiMode]}`}
                  >
                    {aiModeTag(aiMode, capstoneConfig.ai_optional)}
                  </span>
                )}
                {capstoneConfig.requires_approval && (
                  <span className="text-xs font-semibold bg-amber-500/25 text-amber-200 border border-amber-400/30 px-3 py-1.5 rounded-full">
                    Needs approval
                  </span>
                )}
              </div>

              {achievement.activity_code && (
                <p className="text-sm font-mono text-white/35 mb-1">{achievement.activity_code}</p>
              )}
              <h1 className="text-3xl font-bold text-white mb-3 leading-tight">{achievement.title}</h1>
              <p className="text-white/60 leading-relaxed">{achievement.description}</p>

              {aiMode && capstoneConfig.ai_note && (
                <div
                  className={`mt-5 rounded-xl border px-4 py-3 text-sm leading-relaxed ${AI_MODE_CLASSES[aiMode]}`}
                >
                  <span className="font-bold">{AI_MODE_LABELS[aiMode]}:</span>{" "}
                  <span className="text-white/80">{capstoneConfig.ai_note}</span>
                </div>
              )}
            </div>

            {/* ── Submitted / pending / the form ── */}
            {submitted ? (
              <div className="lg:col-start-2 lg:row-start-2">
                <div
                  className="rounded-2xl p-6 border border-green-500/30"
                  style={{ background: "rgba(30,27,75,0.75)" }}
                >
                  <p className="text-green-300 font-bold text-lg mb-1">
                    {xpEnabled ? `Nice — +${achievement.xp} XP 🎉` : "Submitted ✓"}
                  </p>
                  <p className="text-white/40 text-sm">
                    Submitted {new Date(submission!.submitted_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ) : isPending ? (
              <div className="lg:col-start-2 lg:row-start-2">
                <div
                  className="rounded-2xl p-6 border border-amber-500/30"
                  style={{ background: "rgba(30,27,75,0.75)" }}
                >
                  <PendingPoller />
                  <p className="text-amber-300 font-semibold mb-1">Submitted — waiting for review</p>
                  <p className="text-white/40 text-sm">Your instructor will approve this soon.</p>
                </div>
              </div>
            ) : (
              <CapstoneForm achievementSlug={slug} config={capstoneConfig} />
            )}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-4 py-10 relative overflow-x-hidden"
      style={{ background: "linear-gradient(135deg, #1e1b4b 0%, #2e1065 40%, #1e3a8a 100%)" }}>
      <DarkBackground />
      {xpEnabled && <BonusToaster />}

      <div className="relative z-10 max-w-lg mx-auto">
        <Link href="/dashboard" className="text-white/50 text-sm hover:text-white/80 mb-8 inline-flex items-center gap-1">
          ← Back to dashboard
        </Link>

        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs font-semibold bg-indigo-500/30 text-indigo-200 border border-indigo-400/30 px-2.5 py-1 rounded-full">
              +{achievement.xp} XP
            </span>
            {achievement.proof_type === "quiz" && (
              <span className="text-xs font-semibold bg-violet-500/30 text-violet-200 border border-violet-400/30 px-2.5 py-1 rounded-full">
                Quiz
              </span>
            )}
            {achievement.proof_type === "instructor_flag" && (
              <span className="text-xs font-semibold bg-amber-500/25 text-amber-200 border border-amber-400/30 px-2.5 py-1 rounded-full">
                Needs approval
              </span>
            )}
            {achievement.ai_use && (
              <span className="text-xs font-semibold bg-white/10 text-white/60 border border-white/15 px-2.5 py-1 rounded-full">
                {achievement.ai_use === "no_ai" ? "🧠 No AI" : "🤝 AI helps"}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold text-white mb-1">{achievement.title}</h1>
          <p className="text-white/50 text-sm">{achievement.description}</p>
        </div>

        {/* Submission state */}
        {submission?.status === "auto_approved" || submission?.status === "approved" ? (
          <div className="rounded-2xl p-6 border border-green-500/30"
            style={{ background: "rgba(30,27,75,0.75)" }}>
            <p className="text-green-300 font-bold text-lg mb-1">
              {xpEnabled ? `Nice — +${achievement.xp} XP 🎉` : "Submitted ✓"}
            </p>
            <p className="text-white/40 text-sm">
              Submitted {new Date(submission.submitted_at).toLocaleDateString()}
            </p>
          </div>
        ) : submission?.status === "pending" ? (
          <div className="rounded-2xl p-6 border border-amber-500/30"
            style={{ background: "rgba(30,27,75,0.75)" }}>
            <PendingPoller />
            <p className="text-amber-300 font-semibold mb-1">Submitted — waiting for review</p>
            <p className="text-white/40 text-sm">Your instructor will approve this soon.</p>
          </div>
        ) : (
          <div className="rounded-2xl p-6 border border-white/15"
            style={{ background: "rgba(255,255,255,0.1)", backdropFilter: "blur(20px)" }}>
            {submission?.status === "rejected" && (
              <p className="text-red-400 text-sm mb-4">Try again.</p>
            )}
            {renderForm()}
          </div>
        )}

        {/* Team progress */}
        {teamDoneCount > 0 && (
          <p className="text-xs text-white/30 mt-3 px-1">
            {teamDoneCount} / {memberCount ?? teamDoneCount} teammates done
          </p>
        )}
      </div>
    </main>
  );
}

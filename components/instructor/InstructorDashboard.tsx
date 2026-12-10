"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import EmojiPickerInput from "@/components/EmojiPickerInput";
import MessagesTab from "@/components/instructor/MessagesTab";
import CapstoneEvidence from "@/components/instructor/CapstoneEvidence";
import { AI_MODE_LABELS, AI_MODE_CLASSES, aiModeTag } from "@/lib/capstone";
import { AiMode } from "@/lib/types";
import { QuizQuestion, QuizAnswer, calcQuestionXP } from "@/lib/quiz-xp";

type Member = { id: string; name: string };

type PendingSubmission = {
  id: string;
  team_id?: string;
  team_name?: string;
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
};

// Turns one quiz answer into a readable line for the instructor view —
// the raw proof_data only has {question_index, chosen_index, time_elapsed},
// which is meaningless without the achievement's own question/option text.
function formatQuizAnswer(questions: QuizQuestion[], answer: QuizAnswer): string {
  const q = questions[answer.question_index];
  if (!q) return `Q${answer.question_index + 1}: (question no longer exists)`;

  const chosenText = answer.chosen_index !== null ? q.options[answer.chosen_index] ?? "?" : "no answer";
  const xpEarned = calcQuestionXP(q, answer);
  const verdict = xpEarned > 0 ? `✓ correct, +${xpEarned} XP` : "✗ wrong";

  return `Q${answer.question_index + 1}: "${q.question}" → chose "${chosenText}" — ${verdict} (${answer.time_elapsed}s)`;
}

// Readable evidence for Build with AI's own proof types — build_log's
// Before/After/Explain, and checkpoint's Show/Explain/Change. Keeps this
// local rather than touching the classic submissions-tab rendering.
function renderEvidenceLine(label: string, value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  return `${label}: ${String(value)}`;
}

function renderBuildWithAIEvidence(proofData: Record<string, unknown>): string[] {
  const lines: string[] = [];
  const before = proofData.before as Record<string, unknown> | undefined;
  if (before) {
    lines.push("— Before —");
    lines.push(renderEvidenceLine("Change", before.change));
    lines.push(renderEvidenceLine("Idea source", before.idea_source));
    lines.push(renderEvidenceLine("Check plan", before.check_plan));
  }
  const after = proofData.after as Record<string, unknown> | undefined;
  if (after) {
    lines.push("— After —");
    lines.push(renderEvidenceLine("Result", after.result));
    lines.push(renderEvidenceLine("Action", after.action));
    lines.push(renderEvidenceLine("Because", after.because));
  }
  const explain = proofData.explain as Record<string, unknown> | undefined;
  if (explain) {
    lines.push(renderEvidenceLine("Explain", explain.answer));
  }
  const show = proofData.show as Record<string, unknown> | undefined;
  if (show) {
    lines.push(renderEvidenceLine("Show", show.result));
  }
  const change = proofData.change as Record<string, unknown> | undefined;
  if (change) {
    lines.push("— Change —");
    lines.push(renderEvidenceLine("Task", change.task));
    lines.push(renderEvidenceLine("Plan", change.plan));
    lines.push(renderEvidenceLine("Result", change.result));
    lines.push(renderEvidenceLine("Tested", change.tested));
  }
  if (Array.isArray((proofData.explain as Record<string, unknown>)?.answers)) {
    ((proofData.explain as Record<string, unknown>).answers as string[]).forEach((a, i) => {
      lines.push(renderEvidenceLine(`Explain Q${i + 1}`, a));
    });
  }
  if (proofData.extra_changes) {
    lines.push(renderEvidenceLine("Extra changes (not scored)", proofData.extra_changes));
  }
  if (proofData.values) {
    for (const [k, v] of Object.entries(proofData.values as Record<string, string>)) {
      lines.push(renderEvidenceLine(k, v));
    }
  }
  return lines.filter(Boolean);
}

const LEVEL_LABELS: Record<string, string> = {
  not_yet: "Needs help",
  guided: "With hints",
  independent: "On their own",
  adaptive: "Adaptive",
};
const HELP_LABELS: Record<string, string> = {
  none: "None",
  question: "Asked a question",
  hint: "Gave a hint",
  showed_how: "Showed how",
  did_it: "Did it for them",
};
const CRITERIA_LABELS: Record<number, string> = {
  1: "Working product",
  2: "Understanding",
  3: "Leading the AI",
  4: "Judging AI's work",
  5: "Testing & fixing",
};

type TeamInfo = {
  id: string;
  name: string;
  emoji: string | null;
  code: string;
  members: Member[];
  totalXp: number;
  sessionXp: number;
  levelName: string;
};

type SessionInfo = {
  id: string;
  session_number: number;
  title: string;
  is_active: boolean;
};

type AchievementPreview = { id: string; title: string };

type CohortInfo = {
  id: string;
  name: string;
  join_code: string;
  max_teams: number;
  max_team_members: number;
  course_type: "classic" | "build_with_ai";
  xp_enabled: boolean;
};

type BwaiPendingApproval = {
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
};

type BwaiRatingQueueItem = {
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
};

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

type NewQuestion = {
  question: string;
  options: string[];
  correct_index: number;
  xp: number;
};

// Shared question builder — used both when creating a new quiz achievement
// and when editing the questions of an existing one.
function QuizQuestionBuilder({
  questions,
  setQuestions,
}: {
  questions: NewQuestion[];
  setQuestions: React.Dispatch<React.SetStateAction<NewQuestion[]>>;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-zinc-500">Questions</p>
      {questions.map((q, qi) => (
        <div key={qi} className="bg-zinc-800 border border-zinc-700 rounded-lg p-3 flex flex-col gap-2">
          {/* Question text + XP + remove */}
          <div className="flex gap-2 items-start">
            <input
              value={q.question}
              onChange={(e) => setQuestions((prev) => prev.map((x, i) => i === qi ? { ...x, question: e.target.value } : x))}
              placeholder={`Question ${qi + 1}`}
              className="flex-1 bg-zinc-700 text-white rounded px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-xs text-zinc-500">XP</span>
              <input
                type="number"
                value={q.xp}
                min={1}
                onChange={(e) => setQuestions((prev) => prev.map((x, i) => i === qi ? { ...x, xp: parseInt(e.target.value) || 1 } : x))}
                className="w-14 bg-zinc-700 text-white rounded px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            {questions.length > 1 && (
              <button
                onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== qi))}
                className="text-zinc-500 hover:text-rose-400 text-sm px-1 shrink-0"
              >
                ×
              </button>
            )}
          </div>
          {/* Options */}
          <div className="flex flex-col gap-1 pl-1">
            {q.options.map((opt, oi) => (
              <div key={oi} className="flex gap-2 items-center">
                <input
                  type="radio"
                  name={`correct-${qi}`}
                  checked={q.correct_index === oi}
                  onChange={() => setQuestions((prev) => prev.map((x, i) => i === qi ? { ...x, correct_index: oi } : x))}
                  className="accent-emerald-500 shrink-0"
                  title="Mark as correct"
                />
                <input
                  value={opt}
                  onChange={(e) => setQuestions((prev) => prev.map((x, i) => {
                    if (i !== qi) return x;
                    const opts = [...x.options];
                    opts[oi] = e.target.value;
                    return { ...x, options: opts };
                  }))}
                  placeholder={`Option ${oi + 1}`}
                  className="flex-1 bg-zinc-700 text-white rounded px-2 py-1 text-xs outline-none focus:ring-1 focus:ring-indigo-500"
                />
                {q.options.length > 2 && (
                  <button
                    onClick={() => setQuestions((prev) => prev.map((x, i) => {
                      if (i !== qi) return x;
                      const opts = x.options.filter((_, j) => j !== oi);
                      return { ...x, options: opts, correct_index: Math.min(x.correct_index, opts.length - 1) };
                    }))}
                    className="text-zinc-600 hover:text-rose-400 text-sm px-0.5 shrink-0"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
            {q.options.length < 4 && (
              <button
                onClick={() => setQuestions((prev) => prev.map((x, i) => i === qi ? { ...x, options: [...x.options, ""] } : x))}
                className="text-xs text-zinc-600 hover:text-zinc-400 text-left mt-0.5 ml-5"
              >
                + option
              </button>
            )}
          </div>
          <p className="text-xs text-zinc-600 pl-1">● = correct answer</p>
        </div>
      ))}
      <button
        onClick={() => setQuestions((prev) => [...prev, { question: "", options: ["", ""], correct_index: 0, xp: 5 }])}
        className="text-xs text-indigo-400 hover:text-indigo-300 text-left"
      >
        + Add question
      </button>
    </div>
  );
}

function questionsAreValid(questions: NewQuestion[]): boolean {
  return questions.length > 0 && questions.every((q) => q.question.trim() && q.options.length >= 2);
}

type AchievementRow = {
  id: string;
  title: string;
  description: string;
  xp: number;
  is_unlocked: boolean;
  is_secret: boolean;
  sort_order: number;
  block_number: number;
  proof_type: string;
  proof_config: Record<string, unknown>;
  activity_code?: string | null;
  activity_type?: string | null;
  ai_use?: string | null;
  group_code?: string | null;
  group_title?: string | null;
  ai_mode?: string | null;
  criteria_tags?: number[] | null;
};

type CohortStudent = { id: string; name: string; team_name: string | null };

type InstructorMessageRow = {
  id: string;
  student_id: string | null;
  sender: "instructor" | "student";
  content: string | null;
  file_url: string | null;
  file_name: string | null;
  file_type: string | null;
  read_by_instructor: boolean;
  created_at: string;
};

type Props = {
  pending: PendingSubmission[];
  approved: PendingSubmission[];
  teams: TeamInfo[];
  teamlessStudents: Member[];
  cohortStudents: CohortStudent[];
  sessions: SessionInfo[];
  activeSession: SessionInfo | null;
  nextAchievement: AchievementPreview | null;
  lastUnlockedAchievement: AchievementPreview | null;
  sessionAchievements: AchievementRow[];
  chatEnabled: boolean;
  cohort: CohortInfo;
  bwaiPendingApprovals: BwaiPendingApproval[];
  bwaiRatingQueue: BwaiRatingQueueItem[];
  bwaiStudentsEvidence: StudentEvidence[];
  bwaiAllPending: PendingSubmission[];
  bwaiAllApproved: PendingSubmission[];
};

type Tab = "submissions" | "teams" | "achievements" | "session" | "leaderboard" | "messages" | "review" | "observe" | "students";
type GroupBy = "team" | "student" | "achievement";

function groupSubmissions(submissions: PendingSubmission[], groupBy: GroupBy): [string, PendingSubmission[]][] {
  const map = new Map<string, PendingSubmission[]>();
  for (const s of submissions) {
    const key = groupBy === "team" ? (s.team_name ?? "—") : groupBy === "student" ? s.student_name : s.achievement_title;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(s);
  }
  return Array.from(map.entries());
}

function SubmissionGroups({
  submissions,
  groupBy,
  renderActions,
  onScreenshot,
  busy,
}: {
  submissions: PendingSubmission[];
  groupBy: GroupBy;
  renderActions: (s: PendingSubmission) => React.ReactNode;
  onScreenshot: (url: string | null) => void;
  busy: string | null;
}) {
  const groups = groupSubmissions(submissions, groupBy);
  return (
    <div className="flex flex-col gap-6">
      {groups.map(([label, subs]) => (
        <div key={label}>
          <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-2 px-1">
            {label} · {subs.length}
          </p>
          <div className="flex flex-col gap-3">
            {subs.map((s) => (
              <div key={s.id} className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="font-semibold text-sm flex items-center gap-1.5">
                      {s.activity_code && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-zinc-700/60 text-zinc-300 font-mono font-medium">{s.activity_code}</span>
                      )}
                      {s.achievement_title}
                    </p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {groupBy !== "student" && <>{s.student_name} · </>}
                      {groupBy !== "team" && s.team_name && <>{s.team_name} · </>}
                      {new Date(s.submitted_at).toLocaleTimeString()}
                    </p>
                  </div>
                  <span className="text-xs text-zinc-500 bg-zinc-800 px-2 py-1 rounded font-mono">{s.proof_type}</span>
                </div>
                <div className="mb-4">
                  {(() => {
                    const urls: string[] = Array.isArray(s.proof_data.screenshot_urls)
                      ? (s.proof_data.screenshot_urls as string[])
                      : s.screenshot_url
                      ? [s.screenshot_url]
                      : [];
                    return urls.length > 0 ? (
                      <div className={`grid gap-2 mb-2 ${urls.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
                        {urls.map((url, i) => (
                          <img
                            key={i}
                            src={url}
                            alt={`Screenshot ${i + 1}`}
                            onClick={() => onScreenshot(url)}
                            className="rounded-lg max-h-48 object-contain bg-zinc-800 w-full cursor-zoom-in"
                          />
                        ))}
                      </div>
                    ) : null;
                  })()}
                  {(() => {
                    // Capstone cards carry their own labels in proof_config,
                    // so they get a purpose-built view instead of a key dump.
                    if (s.proof_type === "capstone") {
                      return (
                        <div className="bg-zinc-800 rounded-lg p-3">
                          <CapstoneEvidence proofData={s.proof_data} proofConfig={s.proof_config} />
                        </div>
                      );
                    }

                    // Quiz answers are structured records ({question_index,
                    // chosen_index, time_elapsed}), not strings — they need
                    // the achievement's own questions/options to make sense,
                    // so they're rendered separately from everything else.
                    if (s.proof_type === "quiz" && Array.isArray(s.proof_data.answers)) {
                      const questions = (s.proof_config.questions as QuizQuestion[] | undefined) ?? [];
                      const answers = s.proof_data.answers as QuizAnswer[];
                      if (answers.length === 0) return null;
                      return (
                        <div className="bg-zinc-800 rounded-lg p-3 text-xs text-zinc-300 flex flex-col gap-1">
                          {answers.map((answer, i) => (
                            <div key={i}>{formatQuizAnswer(questions, answer)}</div>
                          ))}
                        </div>
                      );
                    }

                    const displayData = Object.fromEntries(
                      Object.entries(s.proof_data).filter(([k]) => k !== "screenshot_urls")
                    );
                    if (Object.keys(displayData).length === 0) return null;

                    // Flatten one level: { values: { "Field": "Answer" } } → individual rows
                    const rows: { label: string; value: string }[] = [];
                    for (const [k, v] of Object.entries(displayData)) {
                      if (v !== null && typeof v === "object" && !Array.isArray(v)) {
                        for (const [subK, subV] of Object.entries(v as Record<string, unknown>)) {
                          rows.push({ label: subK, value: String(subV) });
                        }
                      } else if (Array.isArray(v)) {
                        rows.push({ label: k, value: (v as unknown[]).join(", ") });
                      } else {
                        rows.push({ label: k, value: String(v) });
                      }
                    }

                    return (
                      <div className="bg-zinc-800 rounded-lg p-3 text-xs text-zinc-300 font-mono break-all">
                        {rows.map(({ label, value }) => (
                          <div key={label}><span className="text-zinc-500">{label}:</span> {value}</div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
                {renderActions(s)}
                {s.criteria_tags && s.criteria_tags.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap mt-3 pt-3 border-t border-zinc-800">
                    {s.criteria_tags.map((c) => (
                      <span key={c} className="text-xs px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium">
                        {c} - {CRITERIA_LABELS[c] ?? `C${c}`}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function InstructorDashboard({ pending, approved, teams, teamlessStudents, cohortStudents, sessions, activeSession, nextAchievement, lastUnlockedAchievement, sessionAchievements, chatEnabled: initialChatEnabled, cohort, bwaiPendingApprovals, bwaiRatingQueue, bwaiStudentsEvidence, bwaiAllPending, bwaiAllApproved }: Props) {
  const router = useRouter();
  const isBuildWithAI = cohort.course_type === "build_with_ai";
  // Cohorts can run without XP; hide the numbers rather than show zeroes.
  const xpEnabled = cohort.xp_enabled !== false;
  const [tab, setTab] = useState<Tab>(isBuildWithAI ? "review" : "submissions");
  const [reviewSubView, setReviewSubView] = useState<"review" | "all">("review");
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);
  const [ratingBusy, setRatingBusy] = useState<string | null>(null);
  const [ratingDrafts, setRatingDrafts] = useState<Record<string, { level: string; help_given: string; example: string }>>({});
  const [observeForm, setObserveForm] = useState({ student_id: "", criterion: "", level: "", help_given: "none", example: "", next_day_flag: "", observer: "" });
  const [observeBusy, setObserveBusy] = useState(false);
  const [observeMessage, setObserveMessage] = useState("");
  const [chatEnabled, setChatEnabled] = useState(initialChatEnabled);
  const [groupBy, setGroupBy] = useState<GroupBy>("team");
  const [bwaiGroupBy, setBwaiGroupBy] = useState<GroupBy>("student");

  // Instructor <-> student messages — fetched/polled here (not inside
  // MessagesTab) so the tab bar's unread badge stays live no matter which
  // tab is currently open, same as the Submissions tab's pending count.
  const [instructorMessages, setInstructorMessages] = useState<InstructorMessageRow[]>([]);

  const fetchInstructorMessages = React.useCallback(async () => {
    const res = await fetch("/api/instructor/messages");
    if (res.ok) {
      const { messages } = await res.json();
      setInstructorMessages(messages);
    }
  }, []);

  useEffect(() => {
    fetchInstructorMessages();
    const id = setInterval(fetchInstructorMessages, 8000);
    return () => clearInterval(id);
  }, [fetchInstructorMessages]);

  async function handleMarkStudentRead(studentId: string) {
    setInstructorMessages((prev) =>
      prev.map((m) => (m.student_id === studentId && m.sender === "student" ? { ...m, read_by_instructor: true } : m))
    );
    await fetch("/api/instructor/messages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ student_id: studentId }),
    });
  }

  const unreadMessagesTotal = instructorMessages.filter((m) => m.sender === "student" && !m.read_by_instructor).length;

  // Session tab: local order for drag-and-drop (synced from server below)
  const [localSessions, setLocalSessions] = useState<SessionInfo[]>(sessions);
  const [sessionDragIdx, setSessionDragIdx] = useState<number | null>(null);
  const [sessionDragOverIdx, setSessionDragOverIdx] = useState<number | null>(null);

  useEffect(() => {
    setLocalSessions(sessions);
  }, [sessions]);

  // Achievements tab state
  const [localAchievements, setLocalAchievements] = useState<AchievementRow[]>(sessionAchievements);
  const [editingAchId, setEditingAchId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editBlock, setEditBlock] = useState(1);
  const [editQuestions, setEditQuestions] = useState<NewQuestion[]>([]);

  // Create form state
  const [creating, setCreating] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newBlock, setNewBlock] = useState(1);
  const [newXp, setNewXp] = useState(5);
  const [newFormType, setNewFormType] = useState("screenshot");
  const [newNeedsApproval, setNewNeedsApproval] = useState(true);
  // Type-specific config state
  const [newMinWords, setNewMinWords] = useState(0);
  const [newChecklistItems, setNewChecklistItems] = useState<string[]>(["Item 1"]);
  const [newFieldNames, setNewFieldNames] = useState<string[]>(["Field 1"]);
  const [newCompositeItems, setNewCompositeItems] = useState<string[]>(["Item 1"]);
  const [newQuestions, setNewQuestions] = useState<NewQuestion[]>([
    { question: "", options: ["", ""], correct_index: 0, xp: 5 },
  ]);
  const [achBusy, setAchBusy] = useState<string | null>(null);
  // Per-block drag state — prevents cross-block drops corrupting sort_order
  const [dragInfo, setDragInfo] = useState<{ blockNum: number; idx: number } | null>(null);
  const [dragOverInfo, setDragOverInfo] = useState<{ blockNum: number; idx: number } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Sync metadata (title, description, lock state) from server without clobbering local drag order
  React.useEffect(() => {
    setLocalAchievements((prev) => {
      if (prev.length === 0) return sessionAchievements;
      const serverMap = new Map(sessionAchievements.map((a) => [a.id, a]));
      const updated = prev
        .filter((a) => serverMap.has(a.id))
        .map((a) => ({ ...serverMap.get(a.id)!, sort_order: a.sort_order }));
      // Append any brand-new achievements the server added
      const newOnes = sessionAchievements.filter((a) => !prev.some((p) => p.id === a.id));
      return [...updated, ...newOnes];
    });
  }, [sessionAchievements]);

  useEffect(() => {
    const id = setInterval(() => router.refresh(), 10000);
    return () => clearInterval(id);
  }, [router]);

  const [busy, setBusy] = useState<string | null>(null);
  const [unlockMenuOpen, setUnlockMenuOpen] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [xpOverrides, setXpOverrides] = useState<Record<string, number>>({});
  const [grantAmounts, setGrantAmounts] = useState<Record<string, string>>({});
  const [grantReasons, setGrantReasons] = useState<Record<string, string>>({});

  // Team editing
  const [editingTeam, setEditingTeam] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmoji, setEditEmoji] = useState("");
  const [reassigning, setReassigning] = useState<string | null>(null);
  const [reassignTarget, setReassignTarget] = useState<Record<string, string>>({});
  const [kicking, setKicking] = useState<string | null>(null);
  const [deletingTeam, setDeletingTeam] = useState<string | null>(null);

  // New team creation (Teams tab)
  const [creatingTeam, setCreatingTeam] = useState(false);
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamEmoji, setNewTeamEmoji] = useState("");
  const [createTeamBusy, setCreateTeamBusy] = useState(false);
  const [createTeamError, setCreateTeamError] = useState<string | null>(null);

  function resetCreateTeamForm() {
    setCreatingTeam(false);
    setNewTeamName("");
    setNewTeamEmoji("");
    setCreateTeamError(null);
  }

  async function handleCreateTeam() {
    if (!newTeamName.trim()) return;
    setCreateTeamBusy(true);
    setCreateTeamError(null);
    const res = await fetch("/api/instructor/teams/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newTeamName, emoji: newTeamEmoji }),
    });
    const body = await res.json().catch(() => ({}));
    setCreateTeamBusy(false);
    if (!res.ok) {
      setCreateTeamError(body.error ?? "Something broke. Try again.");
      return;
    }
    resetCreateTeamForm();
    router.refresh();
  }

  // Cohort team limits (Teams tab settings)
  const [settingLimits, setSettingLimits] = useState(false);
  const [limitMaxTeams, setLimitMaxTeams] = useState(cohort.max_teams);
  const [limitMaxMembers, setLimitMaxMembers] = useState(cohort.max_team_members);
  const [limitsBusy, setLimitsBusy] = useState(false);
  const [limitsError, setLimitsError] = useState<string | null>(null);

  function resetLimitsForm() {
    setSettingLimits(false);
    setLimitMaxTeams(cohort.max_teams);
    setLimitMaxMembers(cohort.max_team_members);
    setLimitsError(null);
  }

  async function handleSaveLimits() {
    setLimitsBusy(true);
    setLimitsError(null);
    const res = await fetch("/api/instructor/teams", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ max_teams: limitMaxTeams, max_team_members: limitMaxMembers }),
    });
    const body = await res.json().catch(() => ({}));
    setLimitsBusy(false);
    if (!res.ok) {
      setLimitsError(body.error ?? "Something broke. Try again.");
      return;
    }
    setSettingLimits(false);
    router.refresh();
  }

  async function handleApprove(id: string, xpOverride?: number) {
    setBusy(id);
    await fetch("/api/instructor/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ submission_id: id, action: "approve", xp_override: xpOverride }),
    });
    setBusy(null);
    router.refresh();
  }

  async function handleReject(id: string) {
    setBusy(id);
    await fetch("/api/instructor/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ submission_id: id, action: "reject" }),
    });
    setBusy(null);
    router.refresh();
  }

  async function handleRetract(id: string) {
    setBusy(id);
    const res = await fetch("/api/instructor/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ submission_id: id, action: "retract" }),
    });
    setBusy(null);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      alert(body.error ?? "Retract failed — check the console.");
      return;
    }
    router.refresh();
  }

  function ratingKey(submissionId: string, part: string) {
    return `${submissionId}:${part}`;
  }

  function getRatingDraft(item: BwaiRatingQueueItem) {
    const key = ratingKey(item.submission_id, item.part);
    return (
      ratingDrafts[key] ?? {
        level: item.existing_rating?.level ?? "",
        help_given: item.existing_rating?.help_given ?? "none",
        example: item.existing_rating?.example ?? "",
      }
    );
  }

  function setRatingDraft(item: BwaiRatingQueueItem, patch: Partial<{ level: string; help_given: string; example: string }>) {
    const key = ratingKey(item.submission_id, item.part);
    setRatingDrafts((prev) => ({ ...prev, [key]: { ...getRatingDraft(item), ...patch } }));
  }

  async function handleSaveRating(item: BwaiRatingQueueItem) {
    const draft = getRatingDraft(item);
    if (!draft.level) return;
    const key = ratingKey(item.submission_id, item.part);
    setRatingBusy(key);
    await fetch("/api/instructor/ratings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "submission",
        submission_id: item.submission_id,
        part: item.part,
        level: draft.level,
        help_given: draft.help_given || undefined,
        example: draft.example || undefined,
      }),
    });
    setRatingBusy(null);
    router.refresh();
  }

  async function handleSubmitObservation() {
    if (!observeForm.student_id || !observeForm.criterion || !observeForm.level) {
      setObserveMessage("Pick a student, criterion, and level.");
      return;
    }
    setObserveBusy(true);
    setObserveMessage("");
    const res = await fetch("/api/instructor/ratings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "observation",
        cohort_id: cohort.id,
        student_id: observeForm.student_id,
        criterion: parseInt(observeForm.criterion),
        level: observeForm.level,
        help_given: observeForm.help_given || undefined,
        example: observeForm.example || undefined,
        next_day_flag: observeForm.next_day_flag || undefined,
        observer: observeForm.observer || undefined,
      }),
    });
    setObserveBusy(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setObserveMessage(body.error ?? "Something broke. Try again.");
      return;
    }
    setObserveMessage("Saved.");
    setObserveForm({ student_id: "", criterion: "", level: "", help_given: "none", example: "", next_day_flag: "", observer: "" });
  }

  async function handleGrantXP(teamId: string, xp: number, reason: string) {
    if (!reason.trim()) return;
    setBusy(teamId);
    await fetch("/api/instructor/grant-xp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ team_id: teamId, xp, reason }),
    });
    setGrantAmounts((prev) => ({ ...prev, [teamId]: "" }));
    setGrantReasons((prev) => ({ ...prev, [teamId]: "" }));
    setBusy(null);
    router.refresh();
  }

  async function handleSaveTeam(teamId: string) {
    setBusy(`edit-${teamId}`);
    await fetch("/api/instructor/teams", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ team_id: teamId, name: editName, emoji: editEmoji }),
    });
    setBusy(null);
    setEditingTeam(null);
    router.refresh();
  }

  async function handleReassign(studentId: string) {
    const newTeamId = reassignTarget[studentId];
    if (!newTeamId) return;
    setReassigning(studentId);
    await fetch("/api/instructor/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ student_id: studentId, new_team_id: newTeamId }),
    });
    setReassigning(null);
    setReassignTarget((prev) => { const n = { ...prev }; delete n[studentId]; return n; });
    router.refresh();
  }

  async function handleKick(studentId: string) {
    setKicking(studentId);
    await fetch("/api/instructor/teams", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ student_id: studentId }),
    });
    setKicking(null);
    router.refresh();
  }

  async function handleDeleteTeam(team: TeamInfo) {
    const message =
      team.members.length > 0
        ? `Delete "${team.name}"? Its ${team.members.length} member${team.members.length === 1 ? "" : "s"} will be removed from the team — their accounts stay, but they'll need to join or be added to a new one. This team's earned XP and submissions will also be permanently deleted. This can't be undone.`
        : `Delete "${team.name}" permanently? This can't be undone.`;
    if (!confirm(message)) return;

    setDeletingTeam(team.id);
    await fetch("/api/instructor/teams", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ team_id: team.id }),
    });
    setDeletingTeam(null);
    setEditingTeam(null);
    router.refresh();
  }

  async function handleSwitchSession(sessionNumber: number) {
    setBusy(`session-${sessionNumber}`);
    await fetch("/api/instructor/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionNumber }),
    });
    setBusy(null);
    router.refresh();
  }

  // ── Add / remove sessions ──────────────────────────────────────────────
  const [addingSession, setAddingSession] = useState(false);
  const [newSessionTitle, setNewSessionTitle] = useState("");
  const [availableCohorts, setAvailableCohorts] = useState<{ id: string; name: string }[] | null>(null);
  const [copySourceCohortId, setCopySourceCohortId] = useState("");
  const [sourceCohortSessions, setSourceCohortSessions] = useState<{ session_number: number; title: string }[]>([]);
  const [copySourceSessionNumber, setCopySourceSessionNumber] = useState<number | "">("");
  const [sessionBusy, setSessionBusy] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);

  async function loadAvailableCohorts() {
    if (availableCohorts) return;
    const res = await fetch("/api/instructor/cohort");
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      type CohortRow = { id: string; name: string; is_archived: boolean };
      setAvailableCohorts(
        (body.cohorts as CohortRow[] ?? []).filter((c) => c.id !== cohort.id && !c.is_archived)
      );
    }
  }

  async function handlePickCopySource(sourceCohortId: string) {
    setCopySourceCohortId(sourceCohortId);
    setCopySourceSessionNumber("");
    setSourceCohortSessions([]);
    if (!sourceCohortId) return;
    const res = await fetch(`/api/instructor/sessions?cohort_id=${sourceCohortId}`);
    const body = await res.json().catch(() => ({}));
    if (res.ok) setSourceCohortSessions(body.sessions ?? []);
  }

  function resetAddSessionForm() {
    setAddingSession(false);
    setNewSessionTitle("");
    setCopySourceCohortId("");
    setSourceCohortSessions([]);
    setCopySourceSessionNumber("");
  }

  async function handleAddSession() {
    if (!newSessionTitle.trim()) return;
    setSessionBusy("add");
    setSessionError(null);
    const res = await fetch("/api/instructor/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newSessionTitle.trim(),
        source_cohort_id: copySourceCohortId || undefined,
        source_session_number: copySourceSessionNumber === "" ? undefined : copySourceSessionNumber,
      }),
    });
    const body = await res.json().catch(() => ({}));
    setSessionBusy(null);
    if (!res.ok) {
      setSessionError(body.error ?? "Something broke. Try again.");
      return;
    }
    resetAddSessionForm();
    router.refresh();
  }

  async function handleRemoveSession(sessionNumber: number, title: string) {
    if (!confirm(`Remove "Session ${sessionNumber} — ${title}"? This deletes its achievements too. Blocked if students already submitted something for it.`)) {
      return;
    }
    setSessionBusy(`remove-${sessionNumber}`);
    setSessionError(null);
    const res = await fetch("/api/instructor/sessions", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_number: sessionNumber }),
    });
    const body = await res.json().catch(() => ({}));
    setSessionBusy(null);
    if (!res.ok) {
      setSessionError(body.error ?? "Something broke. Try again.");
      return;
    }
    router.refresh();
  }

  async function persistSessionOrder(newList: SessionInfo[]) {
    setSessionError(null);
    const res = await fetch("/api/instructor/sessions", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ordered_session_ids: newList.map((s) => s.id) }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setSessionError(body.error ?? "Something broke reordering sessions. Try again.");
      setLocalSessions(sessions); // revert to last known-good server order
      return;
    }
    router.refresh();
  }

  function handleSessionDrop(dropIdx: number) {
    if (sessionDragIdx === null || sessionDragIdx === dropIdx) {
      setSessionDragIdx(null);
      setSessionDragOverIdx(null);
      return;
    }

    const moving = localSessions[sessionDragIdx];
    const targetNumber = dropIdx + 1; // 1-based session_number the moved session will take over

    if (!confirm(`Move "Session ${moving.session_number} — ${moving.title}" to Session ${targetNumber}? Every other session shifts to make room.`)) {
      setSessionDragIdx(null);
      setSessionDragOverIdx(null);
      return;
    }

    const reordered = [...localSessions];
    const [moved] = reordered.splice(sessionDragIdx, 1);
    reordered.splice(dropIdx, 0, moved);

    // Renumber locally so the UI reflects the new order immediately, ahead
    // of the server round-trip (session_number is 1-based, in list order).
    const renumbered = reordered.map((s, i) => ({ ...s, session_number: i + 1 }));

    setLocalSessions(renumbered);
    setSessionDragIdx(null);
    setSessionDragOverIdx(null);
    persistSessionOrder(renumbered);
  }

  async function handleLogout() {
    await fetch("/api/instructor/logout", { method: "POST" });
    router.push("/instructor/login");
  }

  async function handleToggleLock(id: string) {
    setAchBusy(id);
    await fetch("/api/instructor/unlock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle", achievement_id: id }),
    });
    setAchBusy(null);
    router.refresh();
  }

  async function handleSaveAchievement(ach: AchievementRow) {
    setAchBusy(ach.id);
    const body: Record<string, unknown> = { id: ach.id, title: editTitle, description: editDesc, block_number: editBlock };
    if (ach.proof_type === "quiz") {
      body.proof_config = { questions: editQuestions };
      body.xp = editQuestions.reduce((sum, q) => sum + q.xp, 0);
    }
    await fetch("/api/instructor/achievements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setAchBusy(null);
    setEditingAchId(null);
    router.refresh();
  }

  async function handleReorder(newList: AchievementRow[]) {
    const updates = newList.map((a, i) => ({ id: a.id, sort_order: i + 1 }));
    await fetch("/api/instructor/achievements", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ updates }),
    });
    router.refresh();
  }

  // Achievements grouped by block_number, sorted by block number.
  // Recalculated whenever localAchievements changes.
  const achievementBlocks = React.useMemo(() => {
    const blockMap = new Map<number, AchievementRow[]>();
    for (const a of localAchievements) {
      if (!blockMap.has(a.block_number)) blockMap.set(a.block_number, []);
      blockMap.get(a.block_number)!.push(a);
    }
    return Array.from(blockMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([blockNum, items]) => ({ blockNum, items }));
  }, [localAchievements]);

  function handleBlockDrop(blockNum: number, dropIdx: number) {
    if (!dragInfo || dragInfo.blockNum !== blockNum || dragInfo.idx === dropIdx) {
      setDragInfo(null);
      setDragOverInfo(null);
      return;
    }
    const blockItems = localAchievements.filter((a) => a.block_number === blockNum);
    const reordered = [...blockItems];
    const [moved] = reordered.splice(dragInfo.idx, 1);
    reordered.splice(dropIdx, 0, moved);

    // Rebuild flat list: blocks in ascending block_number order, each block in its new order.
    // This keeps sort_orders block-clustered after reassignment (1..k for block 1, k+1..m for block 2, …).
    const sortedBlockNums = Array.from(new Set(localAchievements.map((a) => a.block_number))).sort((a, b) => a - b);
    const newFlatList: AchievementRow[] = [];
    for (const bn of sortedBlockNums) {
      if (bn === blockNum) {
        newFlatList.push(...reordered);
      } else {
        newFlatList.push(...localAchievements.filter((a) => a.block_number === bn));
      }
    }

    setLocalAchievements(newFlatList);
    setDragInfo(null);
    setDragOverInfo(null);
    handleReorder(newFlatList);
  }

  async function handleDeleteAchievement(id: string) {
    setDeleteError(null);
    setAchBusy(id);
    const res = await fetch("/api/instructor/achievements", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setAchBusy(null);
    setConfirmDeleteId(null);
    if (!res.ok) {
      const body = await res.json();
      setDeleteError(body.error ?? "Delete failed.");
    } else {
      router.refresh();
    }
  }

  function resetCreateForm() {
    setCreating(false);
    setNewTitle("");
    setNewDesc("");
    setNewBlock(1);
    setNewXp(5);
    setNewFormType("screenshot");
    setNewNeedsApproval(true);
    setNewMinWords(0);
    setNewChecklistItems(["Item 1"]);
    setNewFieldNames(["Field 1"]);
    setNewCompositeItems(["Item 1"]);
    setNewQuestions([{ question: "", options: ["", ""], correct_index: 0, xp: 5 }]);
  }

  async function handleCreateAchievement() {
    if (!newTitle.trim()) return;
    setCreateBusy(true);

    // Build type-specific config extras
    function buildExtra(): Record<string, unknown> {
      if (newFormType === "text") return { min_words: newMinWords };
      if (newFormType === "checklist") return { items: newChecklistItems.filter((i) => i.trim()) };
      if (newFormType === "fields") return { fields: newFieldNames.filter((f) => f.trim()) };
      if (newFormType === "composite") return {
        require: ["screenshot", "checklist"],
        items: newCompositeItems.filter((i) => i.trim()),
      };
      return {};
    }

    let proof_type: string;
    let proof_config: Record<string, unknown>;
    let xp = newXp;

    if (newFormType === "quiz") {
      proof_type = "quiz";
      proof_config = { questions: newQuestions };
      xp = newQuestions.reduce((sum, q) => sum + q.xp, 0);
    } else if (newNeedsApproval) {
      proof_type = "instructor_flag";
      proof_config = { form_type: newFormType, ...buildExtra() };
    } else {
      proof_type = newFormType;
      proof_config = buildExtra();
    }

    const res = await fetch("/api/instructor/achievements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle.trim(),
        description: newDesc.trim(),
        block_number: newBlock,
        xp,
        proof_type,
        proof_config,
      }),
    });

    setCreateBusy(false);
    if (res.ok) {
      resetCreateForm();
      router.refresh();
    }
  }

  async function handleUnlock(action: "release" | "retract") {
    setBusy(`unlock-${action}`);
    await fetch("/api/instructor/unlock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    setBusy(null);
    router.refresh();
  }

  async function handleBulkLock(action: "lock_all" | "unlock_all") {
    setAchBusy(action);
    await fetch("/api/instructor/unlock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    setAchBusy(null);
    router.refresh();
  }

  async function handleToggleChat() {
    const next = !chatEnabled;
    setChatEnabled(next);
    const res = await fetch("/api/instructor/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_enabled: next }),
    });
    if (!res.ok) setChatEnabled(!next); // revert on failure
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-white">
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold">Instructor Dashboard</h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              {cohort.name}
            </span>
            <a
              href="/instructor/cohorts"
              className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors underline decoration-dotted"
            >
              switch
            </a>
          </div>
          {activeSession && (
            <p className="text-xs text-zinc-500">Active: Session {activeSession.session_number} — {activeSession.title}</p>
          )}
        </div>

        <div className="flex items-center gap-3">
          {/* Chat toggle */}
          {activeSession && (
            <button
              onClick={handleToggleChat}
              className="cursor-pointer flex items-center gap-2 text-sm px-3 py-1.5 rounded-lg border transition-all"
              style={chatEnabled
                ? { borderColor: "rgb(63,63,70)", background: "rgb(9,9,11)", color: "rgb(161,161,170)" }
                : { borderColor: "rgb(239,68,68,0.5)", background: "rgba(239,68,68,0.08)", color: "rgb(252,165,165)" }
              }
            >
              <span>{chatEnabled ? "💬" : "🔇"}</span>
              <span>Chat {chatEnabled ? "On" : "Off"}</span>
            </button>
          )}

          {/* Unlock controls */}
          {activeSession && (
            <div className="relative">
              <button
                onClick={() => setUnlockMenuOpen((o) => !o)}
                className="cursor-pointer flex items-center gap-2 text-sm px-3 py-1.5 rounded-lg border border-zinc-700 bg-zinc-900 hover:border-zinc-500 hover:bg-zinc-800 transition-all"
              >
                <span>{lastUnlockedAchievement ? "🔓" : "🔒"}</span>
                <span className="text-zinc-200">Achievements</span>
                <span className="text-zinc-500 text-xs">▾</span>
              </button>

              {unlockMenuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setUnlockMenuOpen(false)} />
                  <div className="absolute right-0 mt-1 w-72 rounded-xl border border-zinc-700 bg-zinc-900 shadow-xl z-20 overflow-hidden">
                    {/* Release Next */}
                    <button
                      onClick={() => handleUnlock("release")}
                      disabled={busy === "unlock-release" || !nextAchievement}
                      className="cursor-pointer w-full text-left px-4 py-3.5 hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors border-b border-zinc-800"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-emerald-400">Release Next</span>
                        <span className="text-xs text-zinc-500">unlock →</span>
                      </div>
                      <div className="mt-1 text-sm text-zinc-200 truncate">
                        {nextAchievement ? nextAchievement.title : "Nothing left to unlock"}
                      </div>
                    </button>
                    {/* Retract Last */}
                    <button
                      onClick={() => handleUnlock("retract")}
                      disabled={busy === "unlock-retract" || !lastUnlockedAchievement}
                      className="cursor-pointer w-full text-left px-4 py-3.5 hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-rose-400">Retract Last</span>
                        <span className="text-xs text-zinc-500">← lock</span>
                      </div>
                      <div className="mt-1 text-sm text-zinc-200 truncate">
                        {lastUnlockedAchievement ? lastUnlockedAchievement.title : "Nothing to retract"}
                      </div>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          <button
            onClick={handleLogout}
            className="cursor-pointer text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            Log out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-zinc-800 px-6 flex gap-1">
        {(isBuildWithAI
          ? (["review", "achievements", "session", "messages", "leaderboard", "observe", "students"] as Tab[])
          : (["submissions", "teams", "achievements", "session", "messages", "leaderboard"] as Tab[])
        ).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-3 text-sm font-medium capitalize transition-colors border-b-2 -mb-px ${
              tab === t
                ? "border-indigo-500 text-white"
                : "border-transparent text-zinc-500 hover:text-zinc-300"
            }`}
          >
            {t === "submissions"
              ? `Submissions${pending.length > 0 ? ` (${pending.length} pending)` : ""}`
              : t === "review"
              ? `Submissions${bwaiPendingApprovals.length + bwaiRatingQueue.filter((i) => !i.existing_rating).length > 0 ? ` (${bwaiPendingApprovals.length + bwaiRatingQueue.filter((i) => !i.existing_rating).length})` : ""}`
              : t === "messages"
              ? `Messages${unreadMessagesTotal > 0 ? ` (${unreadMessagesTotal} new)` : ""}`
              : t === "leaderboard"
              ? "Leaderboard"
              : t === "achievements"
              ? "Achievements"
              : t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      <div className="px-6 py-6 max-w-5xl mx-auto">

        {/* ── Submissions tab ── */}
        {tab === "submissions" && (
          <div>
            {/* Grouping dropdown */}
            <div className="flex items-center gap-2 mb-6">
              <span className="text-xs text-zinc-500">Group by:</span>
              <select
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value as GroupBy)}
                className="bg-zinc-800 text-zinc-200 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer border border-zinc-700"
              >
                <option value="team">Team</option>
                <option value="student">Student</option>
                <option value="achievement">Achievement</option>
              </select>
            </div>

            {/* ── Pending section ── */}
            <div className="mb-8">
              <h2 className="text-sm font-bold text-amber-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
                Pending · {pending.length}
              </h2>
              {pending.length === 0 ? (
                <p className="text-zinc-600 text-sm">Nothing pending. All caught up.</p>
              ) : (
                <SubmissionGroups
                  submissions={pending}
                  groupBy={groupBy}
                  renderActions={(s) => (
                    <div className="flex items-center gap-3 flex-wrap">
                      {xpEnabled && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-zinc-500">XP:</span>
                          <input
                            type="number"
                            value={xpOverrides[s.id] ?? s.achievement_xp}
                            onChange={(e) =>
                              setXpOverrides((prev) => ({ ...prev, [s.id]: parseInt(e.target.value) || 0 }))
                            }
                            className="w-16 bg-zinc-800 text-white rounded px-2 py-1 text-xs outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                      )}
                      <button
                        disabled={busy === s.id}
                        onClick={() => handleApprove(s.id, xpOverrides[s.id] ?? s.achievement_xp)}
                        className="cursor-pointer bg-green-700 hover:bg-green-600 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
                      >
                        Approve
                      </button>
                      <button
                        disabled={busy === s.id}
                        onClick={() => handleReject(s.id)}
                        className="cursor-pointer bg-zinc-700 hover:bg-zinc-600 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                  onScreenshot={setLightbox}
                  busy={busy}
                />
              )}
            </div>

            {/* Divider */}
            <div className="border-t border-zinc-800 mb-8" />

            {/* ── Approved section ── */}
            <div>
              <h2 className="text-sm font-bold text-emerald-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                Approved · {approved.length}
              </h2>
              {approved.length === 0 ? (
                <p className="text-zinc-600 text-sm">No approved submissions yet.</p>
              ) : (
                <SubmissionGroups
                  submissions={approved}
                  groupBy={groupBy}
                  renderActions={(s) => (
                    <button
                      disabled={busy === s.id}
                      onClick={() => handleRetract(s.id)}
                      className="cursor-pointer bg-zinc-800 hover:bg-rose-900 disabled:opacity-50 text-zinc-400 hover:text-rose-300 text-xs font-semibold px-4 py-2 rounded-lg transition-colors border border-zinc-700 hover:border-rose-800"
                    >
                      {busy === s.id ? "Retracting…" : "Retract"}
                    </button>
                  )}
                  onScreenshot={setLightbox}
                  busy={busy}
                />
              )}
            </div>
          </div>
        )}

        {/* ── Achievements ── */}
        {tab === "achievements" && (
          <div>
            {!activeSession ? (
              <p className="text-zinc-500 text-sm">No active session.</p>
            ) : (
              <>
                <div className="flex items-center justify-between mb-5">
                  <p className="text-xs text-zinc-500">
                    Drag rows to reorder within a block. Use <span className="text-zinc-300">Edit</span> to change title, description, or move to a different block.
                  </p>
                  <div className="flex items-center gap-2 shrink-0 ml-4">
                    {localAchievements.length > 0 && (() => {
                      const anyUnlocked = localAchievements.some((a) => a.is_unlocked);
                      const action = anyUnlocked ? "lock_all" : "unlock_all";
                      return (
                        <button
                          disabled={achBusy === "lock_all" || achBusy === "unlock_all"}
                          onClick={() => handleBulkLock(action)}
                          className={`cursor-pointer text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50 ${
                            anyUnlocked
                              ? "bg-red-900/50 hover:bg-red-900 text-red-300 border border-red-800"
                              : "bg-emerald-900/50 hover:bg-emerald-900 text-emerald-300 border border-emerald-800"
                          }`}
                        >
                          {achBusy === "lock_all" || achBusy === "unlock_all"
                            ? "Working…"
                            : anyUnlocked
                            ? "Lock All"
                            : "Unlock All"}
                        </button>
                      );
                    })()}
                    {!creating && (
                      <button
                        onClick={() => setCreating(true)}
                        className="cursor-pointer text-xs font-semibold bg-indigo-700 hover:bg-indigo-600 text-white px-3 py-1.5 rounded-lg transition-colors"
                      >
                        + New Achievement
                      </button>
                    )}
                  </div>
                </div>

                {/* ── Create form ── */}
                {creating && (
                  <div className="bg-zinc-900 border border-indigo-600/40 rounded-xl p-5 mb-6">
                    <p className="text-sm font-bold text-white mb-4">New Achievement</p>

                    <div className="flex flex-col gap-3">
                      {/* Title */}
                      <input
                        type="text"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder="Title"
                        className="bg-zinc-800 text-white rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-indigo-500 w-full"
                      />

                      {/* Description */}
                      <textarea
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                        placeholder="Description"
                        rows={2}
                        className="bg-zinc-800 text-white rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-indigo-500 w-full resize-none"
                      />

                      {/* Block + XP row */}
                      <div className="flex gap-3 flex-wrap">
                        <div className="flex items-center gap-2">
                          <label className="text-xs text-zinc-500 shrink-0">Block</label>
                          <select
                            value={newBlock}
                            onChange={(e) => setNewBlock(parseInt(e.target.value))}
                            className="bg-zinc-800 text-zinc-200 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer border border-zinc-700"
                          >
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                              <option key={n} value={n}>Block {n}</option>
                            ))}
                          </select>
                        </div>
                        {newFormType !== "quiz" ? (
                          <div className="flex items-center gap-2">
                            <label className="text-xs text-zinc-500 shrink-0">XP</label>
                            <input
                              type="number"
                              value={newXp}
                              min={1}
                              onChange={(e) => setNewXp(parseInt(e.target.value) || 1)}
                              className="w-20 bg-zinc-800 text-white rounded px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-indigo-500 border border-zinc-700"
                            />
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <label className="text-xs text-zinc-500 shrink-0">XP</label>
                            <span className="text-xs text-zinc-400 bg-zinc-800 border border-zinc-700 rounded px-3 py-2">
                              {newQuestions.reduce((s, q) => s + q.xp, 0)} (sum of question XP)
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Submission type + approval */}
                      <div className="flex items-center gap-4 flex-wrap">
                        <div className="flex items-center gap-2">
                          <label className="text-xs text-zinc-500 shrink-0">Student submits</label>
                          <select
                            value={newFormType}
                            onChange={(e) => setNewFormType(e.target.value)}
                            className="bg-zinc-800 text-zinc-200 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer border border-zinc-700"
                          >
                            <option value="screenshot">Screenshot</option>
                            <option value="url">URL</option>
                            <option value="text">Text response</option>
                            <option value="checklist">Checklist</option>
                            <option value="fields">Fill in fields</option>
                            <option value="composite">Screenshot + Checklist</option>
                            <option value="quiz">Quiz (auto-graded)</option>
                          </select>
                        </div>
                        {newFormType !== "quiz" && (
                          <label className="flex items-center gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={newNeedsApproval}
                              onChange={(e) => setNewNeedsApproval(e.target.checked)}
                              className="w-4 h-4 rounded accent-indigo-500"
                            />
                            <span className="text-xs text-zinc-300">Needs instructor approval</span>
                          </label>
                        )}
                        {newFormType === "quiz" && (
                          <span className="text-xs text-zinc-500">Auto-graded — no approval needed</span>
                        )}
                      </div>

                      {/* ── Type-specific config ── */}

                      {/* text: minimum word count */}
                      {newFormType === "text" && (
                        <div className="flex items-center gap-2">
                          <label className="text-xs text-zinc-500 shrink-0">Minimum words</label>
                          <input
                            type="number"
                            value={newMinWords}
                            min={0}
                            onChange={(e) => setNewMinWords(parseInt(e.target.value) || 0)}
                            className="w-20 bg-zinc-800 text-white rounded px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-indigo-500 border border-zinc-700"
                          />
                          {newMinWords === 0 && (
                            <span className="text-xs text-zinc-600">No minimum</span>
                          )}
                        </div>
                      )}

                      {/* checklist: list of items */}
                      {newFormType === "checklist" && (
                        <div className="flex flex-col gap-1.5">
                          <p className="text-xs text-zinc-500">Checklist items</p>
                          {newChecklistItems.map((item, i) => (
                            <div key={i} className="flex gap-1.5 items-center">
                              <input
                                value={item}
                                onChange={(e) => setNewChecklistItems((prev) => { const n = [...prev]; n[i] = e.target.value; return n; })}
                                placeholder={`Item ${i + 1}`}
                                className="flex-1 bg-zinc-700 text-white rounded px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                              {newChecklistItems.length > 1 && (
                                <button onClick={() => setNewChecklistItems((prev) => prev.filter((_, j) => j !== i))} className="text-zinc-500 hover:text-rose-400 text-sm px-1">×</button>
                              )}
                            </div>
                          ))}
                          <button onClick={() => setNewChecklistItems((prev) => [...prev, ""])} className="text-xs text-indigo-400 hover:text-indigo-300 text-left">+ Add item</button>
                        </div>
                      )}

                      {/* fields: list of field names */}
                      {newFormType === "fields" && (
                        <div className="flex flex-col gap-1.5">
                          <p className="text-xs text-zinc-500">Field names</p>
                          {newFieldNames.map((name, i) => (
                            <div key={i} className="flex gap-1.5 items-center">
                              <input
                                value={name}
                                onChange={(e) => setNewFieldNames((prev) => { const n = [...prev]; n[i] = e.target.value; return n; })}
                                placeholder={`Field ${i + 1}`}
                                className="flex-1 bg-zinc-700 text-white rounded px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                              {newFieldNames.length > 1 && (
                                <button onClick={() => setNewFieldNames((prev) => prev.filter((_, j) => j !== i))} className="text-zinc-500 hover:text-rose-400 text-sm px-1">×</button>
                              )}
                            </div>
                          ))}
                          <button onClick={() => setNewFieldNames((prev) => [...prev, ""])} className="text-xs text-indigo-400 hover:text-indigo-300 text-left">+ Add field</button>
                        </div>
                      )}

                      {/* composite: checklist items (screenshot is always included) */}
                      {newFormType === "composite" && (
                        <div className="flex flex-col gap-1.5">
                          <p className="text-xs text-zinc-500">Checklist items <span className="text-zinc-600">(screenshot is always required)</span></p>
                          {newCompositeItems.map((item, i) => (
                            <div key={i} className="flex gap-1.5 items-center">
                              <input
                                value={item}
                                onChange={(e) => setNewCompositeItems((prev) => { const n = [...prev]; n[i] = e.target.value; return n; })}
                                placeholder={`Item ${i + 1}`}
                                className="flex-1 bg-zinc-700 text-white rounded px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                              {newCompositeItems.length > 1 && (
                                <button onClick={() => setNewCompositeItems((prev) => prev.filter((_, j) => j !== i))} className="text-zinc-500 hover:text-rose-400 text-sm px-1">×</button>
                              )}
                            </div>
                          ))}
                          <button onClick={() => setNewCompositeItems((prev) => [...prev, ""])} className="text-xs text-indigo-400 hover:text-indigo-300 text-left">+ Add item</button>
                        </div>
                      )}

                      {/* quiz: question builder */}
                      {newFormType === "quiz" && (
                        <QuizQuestionBuilder questions={newQuestions} setQuestions={setNewQuestions} />
                      )}

                      {/* Summary badge */}
                      <div className="flex items-center gap-2 flex-wrap mt-1">
                        <span className="text-xs text-zinc-500">Will create:</span>
                        <span className="text-xs px-2 py-0.5 rounded bg-zinc-700 text-zinc-300 font-mono">
                          {newFormType === "quiz"
                            ? "quiz"
                            : newNeedsApproval
                            ? `instructor_flag › ${newFormType}`
                            : newFormType}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                          Block {newBlock}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded bg-zinc-700 text-zinc-400">
                          +{newXp} XP
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/25">
                          Locked on creation
                        </span>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 mt-1">
                        <button
                          disabled={createBusy || (() => {
                            if (!newTitle.trim()) return true;
                            if (newFormType === "checklist" && !newChecklistItems.some((i) => i.trim())) return true;
                            if (newFormType === "fields" && !newFieldNames.some((f) => f.trim())) return true;
                            if (newFormType === "composite" && !newCompositeItems.some((i) => i.trim())) return true;
                            if (newFormType === "quiz" && !questionsAreValid(newQuestions)) return true;
                            return false;
                          })()}
                          onClick={handleCreateAchievement}
                          className="cursor-pointer bg-indigo-700 hover:bg-indigo-600 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
                        >
                          {createBusy ? "Creating…" : "Create Achievement"}
                        </button>
                        <button
                          onClick={resetCreateForm}
                          className="cursor-pointer text-zinc-500 hover:text-zinc-300 text-xs px-3 py-2 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {deleteError && (
                  <div className="flex items-center justify-between bg-rose-950 border border-rose-800 rounded-lg px-4 py-3 mb-4 text-sm text-rose-300">
                    <span>{deleteError}</span>
                    <button onClick={() => setDeleteError(null)} className="text-rose-500 hover:text-rose-300 ml-4 text-xs">Dismiss</button>
                  </div>
                )}

                {localAchievements.length === 0 ? (
                  <p className="text-zinc-500 text-sm">No achievements yet for this session — create one above.</p>
                ) : (
                <div className="flex flex-col gap-8">
                  {achievementBlocks.map(({ blockNum, items }) => (
                    <div key={blockNum}>
                      <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-2">
                        Block {blockNum} · {items.length} achievement{items.length !== 1 ? "s" : ""}
                      </p>
                      <div className="flex flex-col gap-2">
                        {items.map((ach, idx) => {
                          const isDragging = dragInfo?.blockNum === blockNum && dragInfo?.idx === idx;
                          const isDragOver = dragOverInfo?.blockNum === blockNum && dragOverInfo?.idx === idx && !isDragging;
                          return (
                            <div
                              key={ach.id}
                              draggable
                              onDragStart={() => setDragInfo({ blockNum, idx })}
                              onDragOver={(e) => { e.preventDefault(); setDragOverInfo({ blockNum, idx }); }}
                              onDragLeave={() => setDragOverInfo(null)}
                              onDrop={() => handleBlockDrop(blockNum, idx)}
                              onDragEnd={() => { setDragInfo(null); setDragOverInfo(null); }}
                              className={`bg-zinc-900 border rounded-xl p-4 transition-all ${
                                isDragOver
                                  ? "border-indigo-500 scale-[1.01]"
                                  : isDragging
                                  ? "border-zinc-600 opacity-50"
                                  : "border-zinc-800"
                              }`}
                            >
                              {editingAchId === ach.id ? (
                                /* ── Edit mode ── */
                                <div className="flex flex-col gap-3">
                                  <input
                                    type="text"
                                    value={editTitle}
                                    onChange={(e) => setEditTitle(e.target.value)}
                                    placeholder="Title"
                                    className="bg-zinc-800 text-white rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-indigo-500 w-full"
                                  />
                                  <textarea
                                    value={editDesc}
                                    onChange={(e) => setEditDesc(e.target.value)}
                                    placeholder="Description"
                                    rows={2}
                                    className="bg-zinc-800 text-white rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-indigo-500 w-full resize-none"
                                  />
                                  <div className="flex items-center gap-2">
                                    <label className="text-xs text-zinc-500 shrink-0">Block</label>
                                    <select
                                      value={editBlock}
                                      onChange={(e) => setEditBlock(parseInt(e.target.value))}
                                      className="bg-zinc-800 text-zinc-200 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer border border-zinc-700"
                                    >
                                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                                        <option key={n} value={n}>Block {n}</option>
                                      ))}
                                    </select>
                                  </div>
                                  {ach.proof_type === "quiz" && (
                                    <div className="flex flex-col gap-2 border-t border-zinc-800 pt-3">
                                      <QuizQuestionBuilder questions={editQuestions} setQuestions={setEditQuestions} />
                                      <span className="text-xs text-zinc-500">
                                        Achievement XP will update to {editQuestions.reduce((s, q) => s + q.xp, 0)} (sum of question XP)
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex items-center gap-2">
                                    <button
                                      disabled={achBusy === ach.id || !editTitle.trim() || (ach.proof_type === "quiz" && !questionsAreValid(editQuestions))}
                                      onClick={() => handleSaveAchievement(ach)}
                                      className="cursor-pointer bg-indigo-700 hover:bg-indigo-600 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
                                    >
                                      {achBusy === ach.id ? "Saving…" : "Save"}
                                    </button>
                                    <button
                                      onClick={() => setEditingAchId(null)}
                                      className="cursor-pointer text-zinc-500 hover:text-zinc-300 text-xs px-3 py-2 transition-colors"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                /* ── View mode ── */
                                <div className="flex items-start gap-3">
                                  <span className="text-zinc-600 hover:text-zinc-400 cursor-grab active:cursor-grabbing mt-0.5 select-none text-lg leading-none">
                                    ⠿
                                  </span>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      {ach.activity_code && (
                                        <span className="text-xs px-1.5 py-0.5 rounded bg-zinc-700/60 text-zinc-300 font-mono font-medium">{ach.activity_code}</span>
                                      )}
                                      <p className="text-sm font-semibold text-white">{ach.title}</p>
                                      {ach.is_secret && (
                                        <span className="text-xs px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium">secret</span>
                                      )}
                                      {xpEnabled && (
                                        <span className="text-xs px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-medium">+{ach.xp} XP</span>
                                      )}
                                      {ach.ai_use && (
                                        <span className="text-xs px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/30 font-medium">
                                          {ach.ai_use === "no_ai" ? "🧠 No AI" : "🤝 AI helps"}
                                        </span>
                                      )}
                                      {ach.activity_type && (
                                        <span className="text-xs px-1.5 py-0.5 rounded bg-zinc-700/40 text-zinc-400 font-medium">{ach.activity_type}</span>
                                      )}
                                      {ach.group_code && (
                                        <span className="text-xs px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-medium">
                                          {ach.group_code}{ach.group_title ? ` · ${ach.group_title}` : ""}
                                        </span>
                                      )}
                                      {ach.ai_mode && AI_MODE_LABELS[ach.ai_mode as AiMode] && (
                                        <span className={`text-xs px-1.5 py-0.5 rounded border font-medium ${AI_MODE_CLASSES[ach.ai_mode as AiMode]}`}>
                                          {aiModeTag(ach.ai_mode as AiMode, !!(ach.proof_config as { ai_optional?: boolean })?.ai_optional)}
                                        </span>
                                      )}
                                      {/* Instructor-only: students never see duration or capabilities. */}
                                      {typeof (ach.proof_config as { duration_min?: number })?.duration_min === "number" && (
                                        <span className="text-xs px-1.5 py-0.5 rounded bg-zinc-700/40 text-zinc-400 font-medium">
                                          ⏱ {(ach.proof_config as { duration_min?: number }).duration_min} min
                                          {(ach.proof_config as { duration_estimated?: boolean }).duration_estimated ? " (est.)" : ""}
                                        </span>
                                      )}
                                      {((ach.proof_config as { capabilities?: { primary?: string[] } })?.capabilities?.primary ?? []).map((cap) => (
                                        <span key={cap} className="text-xs px-1.5 py-0.5 rounded bg-zinc-700/40 text-zinc-200 font-bold">
                                          {cap}
                                        </span>
                                      ))}
                                      {((ach.proof_config as { capabilities?: { secondary?: string[] } })?.capabilities?.secondary ?? []).map((cap) => (
                                        <span key={cap} className="text-xs px-1.5 py-0.5 rounded bg-zinc-700/40 text-zinc-400 font-medium">
                                          {cap}
                                        </span>
                                      ))}
                                    </div>
                                    <p className="text-xs text-zinc-500 mt-0.5 truncate">{ach.description}</p>
                                    {ach.criteria_tags && ach.criteria_tags.length > 0 && (
                                      <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                                        {ach.criteria_tags.map((c) => (
                                          <span key={c} className="text-xs px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium">
                                            {c} - {CRITERIA_LABELS[c] ?? `C${c}`}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                  <button
                                    disabled={achBusy === ach.id}
                                    onClick={() => handleToggleLock(ach.id)}
                                    className={`cursor-pointer shrink-0 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50 ${
                                      ach.is_unlocked
                                        ? "bg-emerald-900/50 hover:bg-emerald-900 text-emerald-300 border border-emerald-800"
                                        : "bg-red-900/50 hover:bg-red-900 text-red-300 border border-red-800"
                                    }`}
                                  >
                                    {ach.is_unlocked ? "Unlocked" : "Locked"}
                                  </button>
                                  <button
                                    onClick={() => {
                                      setEditingAchId(ach.id);
                                      setEditTitle(ach.title);
                                      setEditDesc(ach.description);
                                      setEditBlock(ach.block_number);
                                      setEditQuestions((ach.proof_config?.questions as NewQuestion[] | undefined) ?? []);
                                    }}
                                    className="cursor-pointer shrink-0 text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white px-3 py-1.5 rounded-lg transition-colors"
                                  >
                                    Edit
                                  </button>
                                  {confirmDeleteId === ach.id ? (
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        disabled={achBusy === ach.id}
                                        onClick={() => handleDeleteAchievement(ach.id)}
                                        className="cursor-pointer text-xs bg-rose-800 hover:bg-rose-700 disabled:opacity-50 text-rose-200 font-semibold px-3 py-1.5 rounded-lg transition-colors"
                                      >
                                        {achBusy === ach.id ? "Deleting…" : "Confirm"}
                                      </button>
                                      <button
                                        onClick={() => setConfirmDeleteId(null)}
                                        className="cursor-pointer text-xs text-zinc-500 hover:text-zinc-300 px-2 py-1.5 transition-colors"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      onClick={() => { setConfirmDeleteId(ach.id); setDeleteError(null); }}
                                      className="cursor-pointer shrink-0 text-xs text-zinc-600 hover:text-rose-400 px-2 py-1.5 rounded-lg transition-colors"
                                    >
                                      Delete
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ── Teams ── */}
        {tab === "teams" && (
          <div className="flex flex-col gap-6">
            {/* Cohort team limits — settings surface, styled distinctly from team cards below */}
            {!settingLimits ? (
              <button
                onClick={() => setSettingLimits(true)}
                className="cursor-pointer self-start flex items-center gap-2 text-xs font-semibold bg-indigo-950/30 hover:bg-indigo-950/50 text-indigo-200 border-2 border-indigo-500/40 px-4 py-2.5 rounded-lg transition-colors"
              >
                <span className="text-base">⚙️</span>
                Set Team Limits
              </button>
            ) : (
              <div className="rounded-xl p-5 border-2 border-indigo-500/40 bg-indigo-950/30 shadow-[0_0_0_1px_rgba(99,102,241,0.15)]">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-base">⚙️</span>
                  <p className="text-sm font-bold text-indigo-200">Team Limits</p>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-indigo-300/70 bg-indigo-500/10 border border-indigo-500/30 rounded-full px-2 py-0.5">
                    Cohort setting
                  </span>
                </div>
                <p className="text-xs text-indigo-200/50 mb-4">
                  Applies to this cohort only. Lowering a limit below what already exists is blocked — remove teams or members first.
                </p>
                <div className="flex items-end gap-4 flex-wrap">
                  <div className="flex flex-col gap-1">
                    <label className="text-xs text-indigo-200/60">Max teams</label>
                    <input
                      type="number"
                      min={1}
                      value={limitMaxTeams}
                      onChange={(e) => setLimitMaxTeams(parseInt(e.target.value) || 1)}
                      className="w-24 bg-zinc-950 text-white rounded px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 border border-indigo-500/30"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-xs text-indigo-200/60">Max members per team</label>
                    <input
                      type="number"
                      min={1}
                      value={limitMaxMembers}
                      onChange={(e) => setLimitMaxMembers(parseInt(e.target.value) || 1)}
                      className="w-24 bg-zinc-950 text-white rounded px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 border border-indigo-500/30"
                    />
                  </div>
                  <button
                    disabled={limitsBusy || (limitMaxTeams === cohort.max_teams && limitMaxMembers === cohort.max_team_members)}
                    onClick={handleSaveLimits}
                    className="cursor-pointer bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition-colors shadow-[0_0_12px_rgba(99,102,241,0.4)]"
                  >
                    {limitsBusy ? "Saving…" : "Save limits"}
                  </button>
                  <button
                    onClick={resetLimitsForm}
                    className="cursor-pointer text-indigo-300/70 hover:text-indigo-200 text-xs px-3 py-2.5 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
                {limitsError && (
                  <p className="text-rose-400 text-xs mt-3">{limitsError}</p>
                )}
              </div>
            )}

            {/* Create a new, empty team — members are added afterward via "Move to…" below */}
            {!creatingTeam ? (
              <button
                onClick={() => setCreatingTeam(true)}
                disabled={teams.length >= cohort.max_teams}
                className="cursor-pointer self-start text-xs font-semibold bg-indigo-700 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2.5 rounded-lg transition-colors"
                title={teams.length >= cohort.max_teams ? `This cohort is at its ${cohort.max_teams}-team limit` : undefined}
              >
                + Create Team
              </button>
            ) : (
              <div className="bg-zinc-900 border border-indigo-600/40 rounded-xl p-5">
                <p className="text-sm font-bold text-white mb-4">Create Team</p>
                <div className="flex items-end gap-2 flex-wrap">
                  <div className="flex flex-col gap-1">
                    <label className="text-xs text-zinc-500">Emoji</label>
                    <EmojiPickerInput
                      value={newTeamEmoji}
                      onChange={setNewTeamEmoji}
                      className="w-16 bg-zinc-800 text-white rounded px-2 py-2 text-sm outline-none focus:ring-1 focus:ring-indigo-500 text-center"
                    />
                  </div>
                  <div className="flex flex-col gap-1 flex-1 min-w-40">
                    <label className="text-xs text-zinc-500">Team name</label>
                    <input
                      type="text"
                      value={newTeamName}
                      onChange={(e) => setNewTeamName(e.target.value)}
                      placeholder="e.g. The Debuggers"
                      autoFocus
                      className="w-full bg-zinc-800 text-white rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                  <button
                    disabled={createTeamBusy || !newTeamName.trim() || teams.length >= cohort.max_teams}
                    onClick={handleCreateTeam}
                    className="cursor-pointer bg-indigo-700 hover:bg-indigo-600 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition-colors"
                  >
                    {createTeamBusy ? "Creating…" : "Create Team"}
                  </button>
                  <button
                    onClick={resetCreateTeamForm}
                    className="cursor-pointer text-zinc-500 hover:text-zinc-300 text-xs px-3 py-2.5 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
                {teams.length >= cohort.max_teams && (
                  <p className="text-xs text-amber-400 mt-2">
                    This cohort is at its {cohort.max_teams}-team limit — raise it above in Team Limits to add more.
                  </p>
                )}
                {createTeamError && (
                  <p className="text-rose-400 text-xs mt-2">{createTeamError}</p>
                )}
              </div>
            )}

            {teams.map((team) => (
              <div key={team.id} className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">

                {/* Header — view or edit mode */}
                {editingTeam === team.id ? (
                  <div className="flex items-center gap-2 mb-4">
                    <EmojiPickerInput
                      value={editEmoji}
                      onChange={setEditEmoji}
                      placeholder="Emoji"
                      className="w-14 bg-zinc-800 text-white rounded px-2 py-2 text-sm outline-none focus:ring-1 focus:ring-indigo-500 text-center"
                    />
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Team name"
                      className="flex-1 bg-zinc-800 text-white rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <button
                      disabled={busy === `edit-${team.id}` || !editName.trim()}
                      onClick={() => handleSaveTeam(team.id)}
                      className="bg-indigo-700 hover:bg-indigo-600 disabled:opacity-50 text-white text-xs font-semibold px-3 py-2 rounded-lg transition-colors"
                    >
                      {busy === `edit-${team.id}` ? "Saving…" : "Save"}
                    </button>
                    <button
                      onClick={() => setEditingTeam(null)}
                      className="text-zinc-500 hover:text-zinc-300 text-xs px-2 py-2"
                    >
                      Cancel
                    </button>
                    <button
                      disabled={deletingTeam === team.id}
                      onClick={() => handleDeleteTeam(team)}
                      className="ml-auto text-xs bg-zinc-800 hover:bg-rose-900 disabled:opacity-50 text-rose-500 hover:text-rose-300 px-3 py-2 rounded-lg transition-colors"
                    >
                      {deletingTeam === team.id ? "Deleting…" : "Delete team"}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{team.emoji ?? "🏆"}</span>
                      <div>
                        <p className="font-semibold">{team.name}</p>
                        <p className="text-xs text-zinc-500 font-mono">{team.code}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-indigo-400 font-bold">{team.totalXp} XP total</p>
                        <p className="text-xs text-zinc-500">{team.sessionXp} session · {team.levelName}</p>
                      </div>
                      <button
                        onClick={() => { setEditingTeam(team.id); setEditName(team.name); setEditEmoji(team.emoji ?? ""); }}
                        className="text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white px-3 py-1.5 rounded-lg transition-colors"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                )}

                {/* Members with reassign controls */}
                <div className="flex flex-col gap-2 mb-4">
                  {team.members.length === 0 && <span className="text-xs text-zinc-600">No members yet</span>}
                  {team.members.map((m) => (
                    <div key={m.id} className="flex items-center gap-2">
                      <span className="text-xs bg-zinc-800 text-zinc-300 px-3 py-1.5 rounded-lg min-w-24">{m.name}</span>
                      <select
                        value={reassignTarget[m.id] ?? ""}
                        onChange={(e) => setReassignTarget((prev) => ({ ...prev, [m.id]: e.target.value }))}
                        className="bg-zinc-800 text-zinc-400 text-xs rounded px-2 py-1.5 outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                      >
                        <option value="">Move to…</option>
                        {teams
                          .filter((t) => t.id !== team.id && t.members.length < 3)
                          .map((t) => (
                            <option key={t.id} value={t.id}>{t.emoji ?? "🏆"} {t.name}</option>
                          ))}
                      </select>
                      {reassignTarget[m.id] && (
                        <button
                          disabled={reassigning === m.id}
                          onClick={() => handleReassign(m.id)}
                          className="bg-indigo-700 hover:bg-indigo-600 disabled:opacity-50 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
                        >
                          {reassigning === m.id ? "Moving…" : "Move"}
                        </button>
                      )}
                      <button
                        disabled={kicking === m.id}
                        onClick={() => handleKick(m.id)}
                        className="ml-auto text-xs bg-zinc-800 hover:bg-red-900 disabled:opacity-50 text-zinc-500 hover:text-red-300 px-3 py-1.5 rounded-lg transition-colors"
                      >
                        {kicking === m.id ? "Kicking…" : "Kick"}
                      </button>
                    </div>
                  ))}
                </div>

                {/* Grant / Deduct XP */}
                <div className="flex items-center gap-2 flex-wrap border-t border-zinc-800 pt-4">
                  <input
                    type="number"
                    placeholder="XP (use − for deduct)"
                    value={grantAmounts[team.id] ?? ""}
                    onChange={(e) => setGrantAmounts((prev) => ({ ...prev, [team.id]: e.target.value }))}
                    className="w-36 bg-zinc-800 text-white rounded px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <input
                    type="text"
                    placeholder="Reason"
                    value={grantReasons[team.id] ?? ""}
                    onChange={(e) => setGrantReasons((prev) => ({ ...prev, [team.id]: e.target.value }))}
                    className="flex-1 min-w-32 bg-zinc-800 text-white rounded px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    disabled={busy === team.id || !grantAmounts[team.id] || !grantReasons[team.id]}
                    onClick={() =>
                      handleGrantXP(team.id, parseInt(grantAmounts[team.id] ?? "0", 10), grantReasons[team.id] ?? "")
                    }
                    className="bg-indigo-700 hover:bg-indigo-600 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
                  >
                    Grant XP
                  </button>
                </div>

              </div>
            ))}

            {/* ── Students without a team ── */}
            {teamlessStudents.length > 0 && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <span className="text-lg">👤</span>
                  <div>
                    <p className="font-semibold">No Team</p>
                    <p className="text-xs text-zinc-500">{teamlessStudents.length} student{teamlessStudents.length !== 1 ? "s" : ""} unassigned</p>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  {teamlessStudents.map((m) => (
                    <div key={m.id} className="flex items-center gap-2">
                      <span className="text-xs bg-zinc-800 text-zinc-300 px-3 py-1.5 rounded-lg min-w-24">{m.name}</span>
                      <select
                        value={reassignTarget[m.id] ?? ""}
                        onChange={(e) => setReassignTarget((prev) => ({ ...prev, [m.id]: e.target.value }))}
                        className="bg-zinc-800 text-zinc-400 text-xs rounded px-2 py-1.5 outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                      >
                        <option value="">Assign to…</option>
                        {teams
                          .filter((t) => t.members.length < 3)
                          .map((t) => (
                            <option key={t.id} value={t.id}>{t.emoji ?? "🏆"} {t.name}</option>
                          ))}
                      </select>
                      {reassignTarget[m.id] && (
                        <button
                          disabled={reassigning === m.id}
                          onClick={() => handleReassign(m.id)}
                          className="bg-indigo-700 hover:bg-indigo-600 disabled:opacity-50 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
                        >
                          {reassigning === m.id ? "Assigning…" : "Assign"}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Session controller ── */}
        {tab === "session" && (
          <div>
            <p className="text-sm text-zinc-400 mb-6">
              Switching the active session changes which achievements students see on their dashboard. Only one session can be active at a time.
              Sessions are independent per cohort — adding, removing, or reordering here only affects this cohort. Drag a row to reorder.
            </p>

            {sessionError && (
              <div className="flex items-center justify-between bg-rose-950 border border-rose-800 rounded-lg px-4 py-3 mb-4 text-sm text-rose-300">
                <span>{sessionError}</span>
                <button onClick={() => setSessionError(null)} className="text-rose-500 hover:text-rose-300 ml-4 text-xs">Dismiss</button>
              </div>
            )}

            <div className="flex flex-col gap-3 mb-4">
              {localSessions.map((s, idx) => {
                const isDragging = sessionDragIdx === idx;
                const isDragOver = sessionDragOverIdx === idx && !isDragging;
                return (
                  <div
                    key={s.id}
                    draggable
                    onDragStart={() => setSessionDragIdx(idx)}
                    onDragOver={(e) => { e.preventDefault(); setSessionDragOverIdx(idx); }}
                    onDragLeave={() => setSessionDragOverIdx(null)}
                    onDrop={() => handleSessionDrop(idx)}
                    onDragEnd={() => { setSessionDragIdx(null); setSessionDragOverIdx(null); }}
                    className={`flex items-center justify-between rounded-xl px-5 py-4 border cursor-grab active:cursor-grabbing transition-all ${
                      isDragOver
                        ? "border-indigo-500 scale-[1.01]"
                        : isDragging
                        ? "border-zinc-600 opacity-50"
                        : s.is_active
                        ? "bg-indigo-950 border-indigo-700"
                        : "bg-zinc-900 border-zinc-800"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-zinc-600 text-sm select-none">⠿</span>
                      <div>
                        <p className={`text-sm font-semibold ${s.is_active ? "text-indigo-300" : "text-white"}`}>
                          Session {s.session_number} — {s.title}
                        </p>
                        {s.is_active && <p className="text-xs text-indigo-500 mt-0.5">Currently active</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {!s.is_active && (
                        <button
                          disabled={busy === `session-${s.session_number}`}
                          onClick={() => handleSwitchSession(s.session_number)}
                          className="cursor-pointer bg-zinc-700 hover:bg-zinc-600 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
                        >
                          {busy === `session-${s.session_number}` ? "Switching..." : "Make active"}
                        </button>
                      )}
                      <button
                        disabled={sessionBusy === `remove-${s.session_number}`}
                        onClick={() => handleRemoveSession(s.session_number, s.title)}
                        className="cursor-pointer text-xs text-zinc-500 hover:text-rose-400 disabled:opacity-50 px-2 py-2 transition-colors"
                      >
                        {sessionBusy === `remove-${s.session_number}` ? "Removing…" : "Remove"}
                      </button>
                    </div>
                  </div>
                );
              })}
              {localSessions.length === 0 && (
                <p className="text-zinc-500 text-sm">No sessions yet for this cohort — add one below.</p>
              )}
            </div>

            {/* ── Add Session ── */}
            {addingSession ? (
              <div className="bg-zinc-900 border border-indigo-600/40 rounded-xl p-5">
                <p className="text-sm font-bold text-white mb-4">New Session</p>
                <div className="flex flex-col gap-3">
                  <input
                    type="text"
                    value={newSessionTitle}
                    onChange={(e) => setNewSessionTitle(e.target.value)}
                    placeholder="Session title"
                    className="bg-zinc-800 text-white rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-indigo-500 w-full"
                  />

                  <div className="flex flex-col gap-2">
                    <p className="text-xs text-zinc-500">Copy achievements from another cohort's session (optional)</p>
                    <div className="flex gap-2 flex-wrap">
                      <select
                        value={copySourceCohortId}
                        onFocus={loadAvailableCohorts}
                        onChange={(e) => handlePickCopySource(e.target.value)}
                        className="bg-zinc-800 text-zinc-200 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer border border-zinc-700"
                      >
                        <option value="">Skip — start empty</option>
                        {(availableCohorts ?? []).map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                      {copySourceCohortId && (
                        <select
                          value={copySourceSessionNumber}
                          onChange={(e) => setCopySourceSessionNumber(e.target.value ? parseInt(e.target.value) : "")}
                          className="bg-zinc-800 text-zinc-200 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer border border-zinc-700"
                        >
                          <option value="">Which session?</option>
                          {sourceCohortSessions.map((s) => (
                            <option key={s.session_number} value={s.session_number}>
                              Session {s.session_number} — {s.title}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 mt-1">
                    <button
                      disabled={sessionBusy === "add" || !newSessionTitle.trim()}
                      onClick={handleAddSession}
                      className="cursor-pointer bg-indigo-700 hover:bg-indigo-600 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
                    >
                      {sessionBusy === "add" ? "Creating…" : "Create Session"}
                    </button>
                    <button
                      onClick={resetAddSessionForm}
                      className="cursor-pointer text-zinc-500 hover:text-zinc-300 text-xs px-3 py-2 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setAddingSession(true)}
                className="cursor-pointer text-xs font-semibold bg-indigo-700 hover:bg-indigo-600 text-white px-3 py-1.5 rounded-lg transition-colors"
              >
                + Add Session
              </button>
            )}
          </div>
        )}

        {/* ── Messages ── */}
        {tab === "messages" && (
          <MessagesTab
            cohortStudents={cohortStudents}
            messages={instructorMessages}
            onRefresh={fetchInstructorMessages}
            onSelectStudent={handleMarkStudentRead}
          />
        )}

        {/* ── Leaderboard preview ── */}
        {tab === "leaderboard" && (
          <div>
            <p className="text-xs text-zinc-500 mb-3">Live preview — same view as the projector.</p>
            <iframe
              src={`/leaderboard/${cohort.join_code}?embed=1`}
              className="w-full rounded-xl border border-zinc-800"
              style={{ height: "600px" }}
            />
          </div>
        )}

        {/* ── Submissions (Build with AI) ── */}
        {tab === "review" && (
          <div className="flex flex-col gap-6">
            {/* Review / All toggle */}
            <div className="flex gap-1 bg-zinc-900 border border-zinc-800 rounded-lg p-1 w-fit">
              {(["review", "all"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setReviewSubView(v)}
                  className={`cursor-pointer px-4 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors ${
                    reviewSubView === v ? "bg-indigo-600 text-white" : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>

            {reviewSubView === "review" ? (
          <div className="flex flex-col gap-8">
            <div>
              <h2 className="text-sm font-bold text-white mb-3">Needs approval</h2>
              {bwaiPendingApprovals.length === 0 ? (
                <p className="text-zinc-500 text-sm">Nothing pending.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {bwaiPendingApprovals.map((s) => (
                    <div key={s.id} className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
                      <div className="flex items-center justify-between gap-4 mb-2">
                        <div>
                          <p className="text-sm font-semibold text-white flex items-center gap-1.5">
                            {s.activity_code && (
                              <span className="text-xs px-1.5 py-0.5 rounded bg-zinc-700/60 text-zinc-300 font-mono font-medium">{s.activity_code}</span>
                            )}
                            {s.student_name} — {s.achievement_title}
                          </p>
                          {xpEnabled && <p className="text-xs text-zinc-500">+{s.achievement_xp} XP</p>}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            disabled={busy === s.id}
                            onClick={() => handleApprove(s.id)}
                            className="cursor-pointer text-xs font-semibold bg-emerald-900/50 hover:bg-emerald-900 text-emerald-300 border border-emerald-800 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                          >
                            Approve
                          </button>
                          <button
                            disabled={busy === s.id}
                            onClick={() => handleReject(s.id)}
                            className="cursor-pointer text-xs font-semibold bg-red-900/50 hover:bg-red-900 text-red-300 border border-red-800 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                      {s.proof_type === "capstone" ? (
                        <CapstoneEvidence proofData={s.proof_data} proofConfig={s.proof_config} />
                      ) : (
                        renderBuildWithAIEvidence(s.proof_data).map((line, i) => (
                          <p key={i} className="text-xs text-zinc-400">{line}</p>
                        ))
                      )}
                      {s.screenshot_url && (
                        <img
                          src={s.screenshot_url}
                          onClick={() => setLightbox(s.screenshot_url)}
                          className="mt-2 h-20 rounded-lg border border-zinc-700 cursor-zoom-in"
                        />
                      )}
                      {s.criteria_tags && s.criteria_tags.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap mt-3 pt-3 border-t border-zinc-800">
                          {s.criteria_tags.map((c) => (
                            <span key={c} className="text-xs px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium">
                              {c} - {CRITERIA_LABELS[c] ?? `C${c}`}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h2 className="text-sm font-bold text-white mb-3">Awaiting a rating</h2>
              {bwaiRatingQueue.length === 0 ? (
                <p className="text-zinc-500 text-sm">Nothing to rate yet.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {bwaiRatingQueue.map((item) => {
                    const key = ratingKey(item.submission_id, item.part);
                    const draft = getRatingDraft(item);
                    return (
                      <div key={key} className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
                        <p className="text-sm font-semibold text-white mb-1 flex items-center gap-1.5">
                          {item.activity_code && (
                            <span className="text-xs px-1.5 py-0.5 rounded bg-zinc-700/60 text-zinc-300 font-mono font-medium">{item.activity_code}</span>
                          )}
                          {item.student_name} — {item.achievement_title} <span className="text-zinc-500 font-normal">· {item.part_label}</span>
                        </p>
                        {renderBuildWithAIEvidence(item.evidence).map((line, i) => (
                          <p key={i} className="text-xs text-zinc-400">{line}</p>
                        ))}
                        {item.screenshot_url && (
                          <img
                            src={item.screenshot_url}
                            onClick={() => setLightbox(item.screenshot_url)}
                            className="mt-2 h-20 rounded-lg border border-zinc-700 cursor-zoom-in"
                          />
                        )}
                        <div className="flex flex-col gap-2 mt-3 border-t border-zinc-800 pt-3">
                          <div className="flex items-center gap-2">
                            <label className="text-xs text-zinc-500 shrink-0 w-20">Level</label>
                            <select
                              value={draft.level}
                              onChange={(e) => setRatingDraft(item, { level: e.target.value })}
                              className="bg-zinc-800 text-zinc-200 text-xs rounded-lg px-3 py-2 outline-none border border-zinc-700 cursor-pointer w-fit"
                            >
                              <option value="" disabled>Choose one…</option>
                              {["not_yet", "guided", "independent", "adaptive"].map((lvl) => (
                                <option key={lvl} value={lvl}>{LEVEL_LABELS[lvl]}</option>
                              ))}
                            </select>
                          </div>
                          <div className="flex items-center gap-2">
                            <label className="text-xs text-zinc-500 shrink-0 w-20">Help given</label>
                            <select
                              value={draft.help_given}
                              onChange={(e) => setRatingDraft(item, { help_given: e.target.value })}
                              className="bg-zinc-800 text-zinc-200 text-xs rounded-lg px-3 py-2 outline-none border border-zinc-700 cursor-pointer w-fit"
                            >
                              {Object.entries(HELP_LABELS).map(([v, l]) => (
                                <option key={v} value={v}>{l}</option>
                              ))}
                            </select>
                          </div>
                          <input
                            value={draft.example}
                            onChange={(e) => setRatingDraft(item, { example: e.target.value })}
                            placeholder="One concrete example (optional)"
                            className="bg-zinc-800 text-white rounded-lg px-3 py-2 text-xs outline-none border border-zinc-700"
                          />
                          <button
                            disabled={!draft.level || ratingBusy === key}
                            onClick={() => handleSaveRating(item)}
                            className="cursor-pointer self-start text-xs font-semibold bg-indigo-700 hover:bg-indigo-600 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg transition-colors"
                          >
                            {ratingBusy === key ? "Saving…" : item.existing_rating ? "Update rating" : "Save rating"}
                          </button>
                        </div>
                        {item.criteria_tags && item.criteria_tags.length > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap mt-3 pt-3 border-t border-zinc-800">
                            {item.criteria_tags.map((c) => (
                              <span key={c} className="text-xs px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium">
                                {c} - {CRITERIA_LABELS[c] ?? `C${c}`}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
            ) : (
          <div>
            {/* Grouping dropdown */}
            <div className="flex items-center gap-2 mb-6">
              <span className="text-xs text-zinc-500">Group by:</span>
              <select
                value={bwaiGroupBy}
                onChange={(e) => setBwaiGroupBy(e.target.value as GroupBy)}
                className="bg-zinc-800 text-zinc-200 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer border border-zinc-700"
              >
                <option value="student">Student</option>
                <option value="achievement">Achievement</option>
              </select>
            </div>

            {/* ── Pending section ── */}
            <div className="mb-8">
              <h2 className="text-sm font-bold text-amber-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
                Pending · {bwaiAllPending.length}
              </h2>
              {bwaiAllPending.length === 0 ? (
                <p className="text-zinc-600 text-sm">Nothing pending. All caught up.</p>
              ) : (
                <SubmissionGroups
                  submissions={bwaiAllPending}
                  groupBy={bwaiGroupBy}
                  renderActions={(s) => (
                    <div className="flex items-center gap-3 flex-wrap">
                      {xpEnabled && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-zinc-500">XP:</span>
                          <input
                            type="number"
                            value={xpOverrides[s.id] ?? s.achievement_xp}
                            onChange={(e) =>
                              setXpOverrides((prev) => ({ ...prev, [s.id]: parseInt(e.target.value) || 0 }))
                            }
                            className="w-16 bg-zinc-800 text-white rounded px-2 py-1 text-xs outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                      )}
                      <button
                        disabled={busy === s.id}
                        onClick={() => handleApprove(s.id, xpOverrides[s.id] ?? s.achievement_xp)}
                        className="cursor-pointer bg-green-700 hover:bg-green-600 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
                      >
                        Approve
                      </button>
                      <button
                        disabled={busy === s.id}
                        onClick={() => handleReject(s.id)}
                        className="cursor-pointer bg-zinc-700 hover:bg-zinc-600 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                  onScreenshot={setLightbox}
                  busy={busy}
                />
              )}
            </div>

            {/* Divider */}
            <div className="border-t border-zinc-800 mb-8" />

            {/* ── Approved section ── */}
            <div>
              <h2 className="text-sm font-bold text-emerald-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                Approved · {bwaiAllApproved.length}
              </h2>
              {bwaiAllApproved.length === 0 ? (
                <p className="text-zinc-600 text-sm">No approved submissions yet.</p>
              ) : (
                <SubmissionGroups
                  submissions={bwaiAllApproved}
                  groupBy={bwaiGroupBy}
                  renderActions={(s) => (
                    <button
                      disabled={busy === s.id}
                      onClick={() => handleRetract(s.id)}
                      className="cursor-pointer bg-zinc-800 hover:bg-rose-900 disabled:opacity-50 text-zinc-400 hover:text-rose-300 text-xs font-semibold px-4 py-2 rounded-lg transition-colors border border-zinc-700 hover:border-rose-800"
                    >
                      {busy === s.id ? "Retracting…" : "Retract"}
                    </button>
                  )}
                  onScreenshot={setLightbox}
                  busy={busy}
                />
              )}
            </div>
          </div>
            )}
          </div>
        )}

        {/* ── Observe (Build with AI) ── */}
        {tab === "observe" && (
          <div className="max-w-md flex flex-col gap-3">
            <p className="text-xs text-zinc-500">Log a quick observation while walking the room — no submission needed.</p>
            <select
              value={observeForm.student_id}
              onChange={(e) => setObserveForm((p) => ({ ...p, student_id: e.target.value }))}
              className="bg-zinc-800 text-zinc-200 text-sm rounded-lg px-3 py-2 outline-none border border-zinc-700 cursor-pointer"
            >
              <option value="">Student…</option>
              {cohortStudents.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <label className="text-xs text-zinc-500 shrink-0 w-20">Criterion</label>
              <select
                value={observeForm.criterion}
                onChange={(e) => setObserveForm((p) => ({ ...p, criterion: e.target.value }))}
                className="bg-zinc-800 text-zinc-200 text-xs rounded-lg px-3 py-2 outline-none border border-zinc-700 cursor-pointer w-fit"
              >
                <option value="" disabled>Choose one…</option>
                {[1, 2, 3, 4, 5].map((c) => (
                  <option key={c} value={c}>{c} - {CRITERIA_LABELS[c]}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-zinc-500 shrink-0 w-20">Level</label>
              <select
                value={observeForm.level}
                onChange={(e) => setObserveForm((p) => ({ ...p, level: e.target.value }))}
                className="bg-zinc-800 text-zinc-200 text-xs rounded-lg px-3 py-2 outline-none border border-zinc-700 cursor-pointer w-fit"
              >
                <option value="" disabled>Choose one…</option>
                {["not_yet", "guided", "independent", "adaptive"].map((lvl) => (
                  <option key={lvl} value={lvl}>{LEVEL_LABELS[lvl]}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-zinc-500 shrink-0 w-20">Help given</label>
              <select
                value={observeForm.help_given}
                onChange={(e) => setObserveForm((p) => ({ ...p, help_given: e.target.value }))}
                className="bg-zinc-800 text-zinc-200 text-xs rounded-lg px-3 py-2 outline-none border border-zinc-700 cursor-pointer w-fit"
              >
                {Object.entries(HELP_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>
            <input
              value={observeForm.example}
              onChange={(e) => setObserveForm((p) => ({ ...p, example: e.target.value }))}
              placeholder="One concrete example"
              className="bg-zinc-800 text-white rounded-lg px-3 py-2 text-sm outline-none border border-zinc-700"
            />
            <div className="flex items-center gap-2">
              <label className="text-xs text-zinc-500 shrink-0 w-20">Next-day flag</label>
              <select
                value={observeForm.next_day_flag}
                onChange={(e) => setObserveForm((p) => ({ ...p, next_day_flag: e.target.value }))}
                className="bg-zinc-800 text-zinc-200 text-xs rounded-lg px-3 py-2 outline-none border border-zinc-700 cursor-pointer w-fit"
              >
                <option value="">No flag</option>
                <option value="needs_support">Needs support</option>
                <option value="ready">Ready</option>
                <option value="ready_for_stretch">Ready for stretch</option>
              </select>
            </div>
            <input
              value={observeForm.observer}
              onChange={(e) => setObserveForm((p) => ({ ...p, observer: e.target.value }))}
              placeholder="Observer (e.g. Lead, TA)"
              className="bg-zinc-800 text-white rounded-lg px-3 py-2 text-sm outline-none border border-zinc-700"
            />
            {observeMessage && <p className="text-xs text-zinc-400">{observeMessage}</p>}
            <button
              disabled={observeBusy}
              onClick={handleSubmitObservation}
              className="cursor-pointer self-start text-sm font-semibold bg-indigo-700 hover:bg-indigo-600 disabled:opacity-50 text-white px-4 py-2 rounded-lg transition-colors"
            >
              {observeBusy ? "Saving…" : "Save observation"}
            </button>
          </div>
        )}

        {/* ── Students (Build with AI) ── */}
        {tab === "students" && (
          <div className="flex flex-col gap-2">
            {bwaiStudentsEvidence.length === 0 ? (
              <p className="text-zinc-500 text-sm">No students yet.</p>
            ) : (
              bwaiStudentsEvidence.map((s) => (
                <div key={s.id} className="bg-zinc-900 border border-zinc-800 rounded-xl">
                  <button
                    onClick={() => setExpandedStudentId(expandedStudentId === s.id ? null : s.id)}
                    className="cursor-pointer w-full text-left px-4 py-3 flex items-center justify-between gap-4"
                  >
                    <p className="text-sm font-semibold text-white">{s.name}</p>
                    <div className="flex items-center gap-3 text-xs text-zinc-400 shrink-0">
                      <span>{s.doneCount}/{s.totalCount} done</span>
                      {s.latestNextDayFlag && (
                        <span className="px-2 py-0.5 rounded-full bg-zinc-800 border border-zinc-700">
                          {s.latestNextDayFlag === "needs_support" ? "Needs support" : s.latestNextDayFlag === "ready" ? "Ready" : "Ready for stretch"}
                        </span>
                      )}
                    </div>
                  </button>
                  {expandedStudentId === s.id && (
                    <div className="px-4 pb-4 border-t border-zinc-800 pt-3 flex flex-col gap-2 text-xs text-zinc-400">
                      <p>Build Log match rate: {s.buildLogMatch.matched} matched · {s.buildLogMatch.partly} partly · {s.buildLogMatch.didnt_match} didn&apos;t match</p>
                      <p>Idea source: {s.ideaSource.me} me · {s.ideaSource.ai} AI · {s.ideaSource.both} both</p>
                      <p>Quiz scores: {s.quizScores.length === 0 ? "none yet" : s.quizScores.map((q) => `${q.title} (+${q.xp})`).join(", ")}</p>
                      <p>Catches: {s.catchesCount}</p>
                      <p>Ratings by criterion: {Object.keys(s.ratingsByCriterion).length === 0 ? "none yet" : Object.entries(s.ratingsByCriterion).map(([c, n]) => `${CRITERIA_LABELS[Number(c)] ?? `C${c}`}: ${n}`).join(", ")}</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

      </div>

      {/* Lightbox */}
      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 cursor-zoom-out p-4"
        >
          <img
            src={lightbox}
            alt="Full screen screenshot"
            className="max-w-full max-h-full rounded-lg object-contain"
          />
        </div>
      )}
    </main>
  );
}

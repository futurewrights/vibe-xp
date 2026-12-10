export type Cohort = {
  id: string;
  name: string;
  join_code: string;
  active_session_id: number | null;
  chat_enabled: boolean;
  is_archived: boolean;
  max_teams: number;
  max_team_members: number;
  course_type: "classic" | "build_with_ai";
  // false → this cohort runs with no XP and no leaderboard.
  xp_enabled: boolean;
  created_at: string;
};

// How a student is expected to work with AI on a capstone card.
export type AiMode =
  | "human_only"
  | "ai_consultation"
  | "human_ai_collaboration"
  | "human_directed_ai_execution";

export type Team = {
  id: string;
  code: string;
  name: string;
  emoji: string | null;
  cohort_id: string;
  created_at: string;
};

export type Student = {
  id: string;
  team_id: string | null;
  cohort_id: string;
  display_name: string;
  email: string;
  created_at: string;
};

export type TeamMember = {
  id: string;
  team_id: string;
  student_id: string;
  joined_at: string;
};

export type Achievement = {
  id: string;
  cohort_id: string;
  slug: string;
  session_number: number;
  block_number: number;
  title: string;
  description: string;
  xp: number;
  proof_type: string;
  proof_config: Record<string, unknown>;
  is_secret: boolean;
  is_active: boolean;
  is_unlocked: boolean;
  activity_code: string | null;
  // The category students and instructors think in. `proof_type` is the form
  // and validator engine behind it — a new category can reuse an existing one.
  activity_type:
    | "build_log"
    | "quick_check"
    | "catch"
    | "milestone"
    | "checkpoint"
    | "reflect"
    | "capstone"
    | null;
  ai_use: "no_ai" | "ai_helps" | null;
  // Dashboard grouping for cohorts that use it; null falls back to block_number.
  group_code: string | null;
  group_title: string | null;
  ai_mode: AiMode | null;
  lo_tags: string[] | null;
  criteria_tags: number[] | null;
};

export type Submission = {
  id: string;
  team_id: string;
  student_id: string;
  achievement_id: string;
  proof_data: Record<string, unknown>;
  screenshot_url: string | null;
  status: "auto_approved" | "pending" | "approved" | "rejected" | "retracted";
  xp_awarded: number;
  submission_rank: number | null;
  bonus_xp: number;
  submitted_at: string;
  reviewed_at: string | null;
};

export type Session = {
  id: string;
  cohort_id: string;
  session_number: number;
  title: string;
};

export type InstructorAction = {
  id: string;
  instructor_email: string;
  submission_id: string | null;
  team_id: string | null;
  action: string;
  xp_delta: number;
  note: string | null;
  created_at: string;
};

export type ManualXpGrant = {
  id: string;
  team_id: string;
  xp: number;
  reason: string;
  granted_by: string;
  created_at: string;
};

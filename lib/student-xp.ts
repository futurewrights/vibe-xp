import { createServerClient } from "@/lib/supabase-server";
import { xpToLevel, LevelInfo } from "@/lib/levels";

export type StudentXP = {
  totalXp: number;
  levelInfo: LevelInfo;
};

// Build with AI's individual-student equivalent of getTeamXP. No team
// multiplier, no speed-rank bonus — just xp_awarded + rating_xp (the
// instructor's rating-dependent XP, e.g. a Build Log's Explain section)
// summed across confirmed submissions, plus any direct student grants.
export async function getStudentXP(studentId: string): Promise<StudentXP> {
  const supabase = createServerClient();

  const [{ data: submissions }, { data: grants }] = await Promise.all([
    supabase
      .from("submissions")
      .select("xp_awarded, rating_xp")
      .eq("student_id", studentId)
      .in("status", ["auto_approved", "approved"]),
    supabase
      .from("manual_xp_grants")
      .select("xp")
      .eq("student_id", studentId),
  ]);

  const totalXp =
    (submissions ?? []).reduce((sum, s) => sum + s.xp_awarded + s.rating_xp, 0) +
    (grants ?? []).reduce((sum, g) => sum + g.xp, 0);

  return { totalXp, levelInfo: xpToLevel(totalXp) };
}

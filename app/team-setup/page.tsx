import { requireAuth } from "@/lib/require-auth";
import { createServerClient } from "@/lib/supabase-server";
import { isBuildWithAI } from "@/lib/course-type";
import { redirect } from "next/navigation";
import TeamSetupClient from "@/components/TeamSetupClient";

export default async function TeamSetupPage() {
  const user = await requireAuth();
  const supabase = createServerClient();

  const { data: student } = await supabase
    .from("students")
    .select("team_id, cohort_id")
    .eq("id", user.id)
    .maybeSingle();

  // Already on a team — nothing to set up.
  if (student?.team_id) redirect("/dashboard");

  // Build with AI has no teams at all — there's nothing to set up here.
  if (student?.cohort_id) {
    const { data: cohort } = await supabase
      .from("cohorts")
      .select("course_type")
      .eq("id", student.cohort_id)
      .maybeSingle();
    if (cohort && isBuildWithAI(cohort)) redirect("/dashboard");
  }

  return <TeamSetupClient />;
}

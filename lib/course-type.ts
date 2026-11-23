import type { Cohort } from "./types";

export function isBuildWithAI(cohort: Pick<Cohort, "course_type">): boolean {
  return cohort.course_type === "build_with_ai";
}

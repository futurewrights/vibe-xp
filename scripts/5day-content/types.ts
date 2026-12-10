// Shared shape for the 5-day bootcamp's per-day content modules.
//
// Each day is a data file (day2.ts, day3.ts, …). Adding a day means adding a
// module and listing it in scripts/seed-5day-cohort.ts — no runner changes.

import { CapstoneConfig } from "../../lib/capstone";
import { AiMode } from "../../lib/types";

export type CapstoneCard = {
  slug: string; // d<day>-<code>, lowercase, dots as dashes
  activity_code: string; // the card code exactly, e.g. "P1.1"
  title: string; // "Stage - Activity"
  description: string; // verbatim from the course doc
  block_number: number; // group ordinal, keeps the instructor tab grouped
  group_code: string; // e.g. "P1"
  group_title: string; // e.g. "Define the problem"
  ai_mode: AiMode;
  config: CapstoneConfig;
};

export type DayContent = {
  session_number: number;
  title: string;
  cards: CapstoneCard[];
};

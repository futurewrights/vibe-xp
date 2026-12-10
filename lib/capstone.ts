// The `capstone` proof type: a data-driven activity card.
//
// Each card's proof_config decides what the student hands in, so a new card is
// a new row — never a new component. Nothing in here assumes a particular
// course or set of stages, so another activity category can reuse this engine.
//
// This file is imported by both server routes and client components, so it must
// stay free of server-only imports.

import { AiMode } from "@/lib/types";

// ── Files ────────────────────────────────────────────────────────────────

export type FileKind = "image" | "pdf" | "text_file";

// The one place a FileKind turns into MIME types. The upload route's server
// check and the form's `accept` attribute both read from here, so they can't
// drift apart.
export const MIME_BY_FILE_KIND: Record<FileKind, string[]> = {
  image: ["image/png", "image/jpeg", "image/webp"],
  pdf: ["application/pdf"],
  text_file: ["text/plain", "text/markdown"],
};

// Browsers routinely send an empty or odd MIME type for .md, so extension is a
// fallback for text files only.
const TEXT_FILE_EXTENSIONS = [".md", ".markdown", ".txt"];

export const ALL_FILE_KINDS: FileKind[] = ["image", "pdf", "text_file"];

export function isFileKind(value: string): value is FileKind {
  return (ALL_FILE_KINDS as string[]).includes(value);
}

// Parses an `accept` form field like "image,pdf" into FileKinds, ignoring
// anything unrecognised. Returns null when there's nothing usable, so callers
// can fall back to their own default rather than silently allowing everything.
export function parseFileKinds(raw: string | null | undefined): FileKind[] | null {
  if (!raw) return null;
  const kinds = raw
    .split(",")
    .map((k) => k.trim().toLowerCase())
    .filter(isFileKind);
  return kinds.length > 0 ? Array.from(new Set(kinds)) : null;
}

export function mimeTypesFor(kinds: FileKind[]): string[] {
  return Array.from(new Set(kinds.flatMap((k) => MIME_BY_FILE_KIND[k])));
}

export function fileMatchesKinds(fileName: string, fileType: string, kinds: FileKind[]): boolean {
  if (fileType && mimeTypesFor(kinds).includes(fileType)) return true;
  if (kinds.includes("text_file")) {
    const lower = fileName.toLowerCase();
    if (TEXT_FILE_EXTENSIONS.some((ext) => lower.endsWith(ext))) return true;
  }
  return false;
}

// What goes in an <input type="file" accept="...">. Extensions are included for
// text files because the MIME type alone isn't reliable for .md.
export function acceptAttributeFor(kinds: FileKind[]): string {
  const parts = mimeTypesFor(kinds);
  if (kinds.includes("text_file")) parts.push(...TEXT_FILE_EXTENSIONS);
  return parts.join(",");
}

const FILE_KIND_NOUNS: Record<FileKind, string> = {
  image: "a photo",
  pdf: "a PDF",
  text_file: "a text file",
};

const FILE_KIND_FORMATS: Record<FileKind, string> = {
  image: "PNG, JPEG, WebP",
  pdf: "PDF",
  text_file: "TXT, MD",
};

function joinWithOr(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} or ${parts[parts.length - 1]}`;
}

// "Upload a photo or PDF" — the dashed picker's label.
export function uploadLabelFor(kinds: FileKind[]): string {
  const nouns = kinds.map((k) => FILE_KIND_NOUNS[k]);
  // "a photo" + "a PDF" reads better as "a photo or PDF".
  const trimmed = nouns.map((n, i) => (i === 0 ? n : n.replace(/^an? /, "")));
  return `Upload ${joinWithOr(trimmed)}`;
}

// "PNG, JPEG, WebP or PDF only." — error copy that names what IS allowed.
export function allowedFormatsSentence(kinds: FileKind[]): string {
  return `${joinWithOr(kinds.map((k) => FILE_KIND_FORMATS[k]))} only.`;
}

// ── Fields ───────────────────────────────────────────────────────────────

export type CapstoneFieldKind =
  | "short_text" // one line
  | "long_text" // textarea: lists, multi-part answers, pasted docs
  | "url" // validated http(s) link
  | "file" // one uploaded file of an accepted kind
  | "text_or_file" // type/paste text OR upload a file; either satisfies required
  | "choice"; // pick one of `options`

export type CapstoneField = {
  id: string; // unique within the card, snake_case
  label: string; // shown above the input
  kind: CapstoneFieldKind;
  required: boolean;
  accept?: FileKind[]; // for "file" and "text_or_file"
  placeholder?: string;
  options?: string[]; // only for "choice"
};

export const DEFAULT_ACCEPT: FileKind[] = ["image"];

export function acceptFor(field: CapstoneField): FileKind[] {
  return field.accept && field.accept.length > 0 ? field.accept : DEFAULT_ACCEPT;
}

export function fieldTakesFile(field: CapstoneField): boolean {
  return field.kind === "file" || field.kind === "text_or_file";
}

export function fieldTakesText(field: CapstoneField): boolean {
  return field.kind !== "file";
}

// ── Config + proof data ──────────────────────────────────────────────────

export type CapstoneSection = {
  instructions: string;
  fields: CapstoneField[];
};

export type CapstoneConfig = {
  ai_note: string; // the rule after the colon in "AI participation"
  ai_optional: boolean; // true when the card marks the mode "(optional)"
  hints: string[];
  examples: string[];
  submission: CapstoneSection;
  thinking?: { question: string; fields: CapstoneField[] }; // omitted when the card has none
  requires_approval: boolean;
  duration_min: number; // instructor-only
  duration_estimated: boolean; // true when the source says "(est.)"
  capabilities: { primary: string[]; secondary: string[] }; // instructor-only
};

export type CapstoneFileValue = { url: string; name: string; type: string };

export type CapstoneProofData = {
  values: Record<string, string>; // text answers by field id
  files: Record<string, CapstoneFileValue>; // uploaded files by field id
  hints_used: number; // hints revealed before submitting
  example_opened: boolean;
};

// Every field on the card, submission first then "show your thinking".
export function allCapstoneFields(config: CapstoneConfig): CapstoneField[] {
  return [...(config.submission?.fields ?? []), ...(config.thinking?.fields ?? [])];
}

// Instructor thumbnails across the app read submissions.screenshot_url, so a
// capstone surfaces its first uploaded IMAGE there. PDFs and text files stay in
// proof_data only — they'd render as a broken <img>.
export function firstImageUrl(proofData: Record<string, unknown>): string | null {
  const files = (proofData?.files ?? {}) as Record<string, CapstoneFileValue>;
  for (const file of Object.values(files)) {
    if (file?.url && MIME_BY_FILE_KIND.image.includes(file.type)) return file.url;
  }
  return null;
}

// ── AI participation modes ───────────────────────────────────────────────

export const AI_MODE_LABELS: Record<AiMode, string> = {
  human_only: "Human-only",
  ai_consultation: "AI consultation",
  human_ai_collaboration: "Human-AI collaboration",
  human_directed_ai_execution: "Human-directed AI execution",
};

export const AI_MODE_EMOJI: Record<AiMode, string> = {
  human_only: "🧠",
  ai_consultation: "💬",
  human_ai_collaboration: "🤝",
  human_directed_ai_execution: "🛠️",
};

// "🧠 Human-only" / "💬 AI consultation (optional)"
export function aiModeTag(mode: AiMode, optional: boolean): string {
  return `${AI_MODE_EMOJI[mode]} ${AI_MODE_LABELS[mode]}${optional ? " (optional)" : ""}`;
}

// Tailwind classes per mode, so the tag is scannable at a glance. Shared by the
// student card and the instructor's Achievements tab.
export const AI_MODE_CLASSES: Record<AiMode, string> = {
  human_only: "bg-sky-500/20 text-sky-200 border-sky-400/30",
  ai_consultation: "bg-emerald-500/20 text-emerald-200 border-emerald-400/30",
  human_ai_collaboration: "bg-violet-500/20 text-violet-200 border-violet-400/30",
  human_directed_ai_execution: "bg-amber-500/20 text-amber-200 border-amber-400/30",
};

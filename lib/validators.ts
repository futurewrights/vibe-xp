import { QuizQuestion, QuizAnswer } from "@/lib/quiz-xp";
import {
  CapstoneConfig,
  CapstoneField,
  CapstoneProofData,
  acceptFor,
  allCapstoneFields,
  allowedFormatsSentence,
  fileMatchesKinds,
} from "@/lib/capstone";

export type ValidationResult = {
  valid: boolean;
  reason?: string;
};

export function validateScreenshot(screenshotUrl: string | null): ValidationResult {
  if (!screenshotUrl) return { valid: false, reason: "Screenshot is required." };
  return { valid: true };
}

export function validateUrl(proofData: Record<string, unknown>): ValidationResult {
  const url = proofData.url as string | undefined;
  if (!url?.trim()) return { valid: false, reason: "URL is required." };
  try {
    const parsed = new URL(url.trim());
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return { valid: false, reason: "URL must start with http:// or https://" };
    }
  } catch {
    return { valid: false, reason: "That doesn't look like a valid URL." };
  }
  return { valid: true };
}

export function validateText(
  proofData: Record<string, unknown>,
  config: Record<string, unknown>
): ValidationResult {
  const text = proofData.text as string | undefined;
  if (!text?.trim()) return { valid: false, reason: "Text is required." };
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  const minWords = (config.min_words as number) ?? 0;
  if (wordCount < minWords) {
    return { valid: false, reason: `Need at least ${minWords} words — you have ${wordCount}.` };
  }
  return { valid: true };
}

export function validateChecklist(
  proofData: Record<string, unknown>,
  config: Record<string, unknown>
): ValidationResult {
  const items = (config.items as string[]) ?? [];
  const checked = (proofData.checked as string[]) ?? [];
  const missing = items.filter((item) => !checked.includes(item));
  if (missing.length > 0) {
    return { valid: false, reason: `Not all items checked: ${missing.join(", ")}` };
  }
  return { valid: true };
}

export function validateFields(
  proofData: Record<string, unknown>,
  config: Record<string, unknown>
): ValidationResult {
  const fields = (config.fields as string[]) ?? [];
  const values = (proofData.values as Record<string, string>) ?? {};
  const empty = fields.filter((f) => !values[f]?.trim());
  if (empty.length > 0) {
    return { valid: false, reason: `Fill in all fields: ${empty.join(", ")}` };
  }
  return { valid: true };
}

export function validateQuiz(proofData: Record<string, unknown>, config: Record<string, unknown>): ValidationResult {
  const questions = (config.questions as QuizQuestion[]) ?? [];
  const answers = (proofData.answers as QuizAnswer[]) ?? [];
  if (answers.length !== questions.length) {
    return { valid: false, reason: "All questions must be answered." };
  }
  for (const answer of answers) {
    if (typeof answer.chosen_index !== "number" && answer.chosen_index !== null) {
      return { valid: false, reason: "Invalid answer format." };
    }
    if (typeof answer.time_elapsed !== "number") {
      return { valid: false, reason: "Invalid timing data." };
    }
  }
  return { valid: true };
}

// build_log: Before is fetched by app/api/submit/route.ts (from
// build_log_befores) and copied into proofData.before before this runs, so
// the function itself stays pure — it never touches the database directly.
export function validateBuildLog(
  proofData: Record<string, unknown>,
  screenshotUrl: string | null,
  config: Record<string, unknown>
): ValidationResult {
  const before = proofData.before as Record<string, unknown> | undefined;
  if (!before) {
    return { valid: false, reason: "Save your Before first — it has to lock in before you can submit After." };
  }

  const after = proofData.after as { result?: string; action?: string; because?: string } | undefined;
  if (!after?.result || !after?.action) {
    return { valid: false, reason: "Fill in your After — what happened, and what you did about it." };
  }
  if ((after.result === "partly" || after.result === "didnt_match") && !after.because?.trim()) {
    return { valid: false, reason: "Say why in \"because\" — required when it didn't fully match." };
  }

  if (config.require_screenshot !== false && !screenshotUrl) {
    return { valid: false, reason: "Screenshot is required." };
  }

  const explainConfig = config.explain as { template?: string } | undefined;
  if (explainConfig) {
    const explain = proofData.explain as { answer?: string } | undefined;
    if (!explain?.answer?.trim()) {
      return { valid: false, reason: "Fill in the Explain blanks." };
    }
  }

  return { valid: true };
}

// checkpoint: unlike other proof types, a checkpoint can be partially
// complete and still submit — each part (show/explain/change) earns its own
// XP independently (see lib/checkpoint-xp.ts). The one thing this validator
// requires is the Show part, so a totally empty submission can't occupy the
// achievement's one-submission-per-student slot.
export function validateCheckpoint(
  proofData: Record<string, unknown>,
  screenshotUrl: string | null,
  config: Record<string, unknown>
): ValidationResult {
  const show = proofData.show as { result?: string } | undefined;
  if (!show?.result) {
    return { valid: false, reason: "Fill in Show — does it meet your requirement?" };
  }
  const showConfig = config.show as { require_screenshot?: boolean } | undefined;
  if (showConfig?.require_screenshot !== false && !screenshotUrl) {
    return { valid: false, reason: "Screenshot is required for Show." };
  }
  return { valid: true };
}

export function validateComposite(
  proofData: Record<string, unknown>,
  screenshotUrl: string | null,
  config: Record<string, unknown>
): ValidationResult {
  const required = (config.require as string[]) ?? [];

  for (const type of required) {
    let result: ValidationResult;
    if (type === "screenshot") {
      result = validateScreenshot(screenshotUrl);
    } else if (type === "checklist") {
      result = validateChecklist(proofData, config);
    } else if (type === "url") {
      result = validateUrl(proofData);
    } else if (type === "text") {
      result = validateText(proofData, config);
    } else if (type === "fields") {
      result = validateFields(proofData, config);
    } else {
      continue;
    }
    if (!result.valid) return result;
  }

  return { valid: true };
}

// capstone: every field the card declares is checked against its own kind.
// A card is submitted or not — there's no partial credit and no grading here.
export function validateCapstone(
  proofData: Record<string, unknown>,
  config: Record<string, unknown>
): ValidationResult {
  const cfg = config as unknown as CapstoneConfig;
  const data = proofData as unknown as CapstoneProofData;
  const values = data.values ?? {};
  const files = data.files ?? {};

  for (const field of allCapstoneFields(cfg)) {
    const result = validateCapstoneField(field, values[field.id], files[field.id]);
    if (!result.valid) return result;
  }

  return { valid: true };
}

function validateCapstoneField(
  field: CapstoneField,
  rawValue: string | undefined,
  file: { url?: string; name?: string; type?: string } | undefined
): ValidationResult {
  const text = (rawValue ?? "").trim();
  const hasFile = !!file?.url;

  // An optional field that's been left alone is fine — but anything the
  // student DID fill in still has to be valid.
  const empty = !text && !hasFile;
  if (empty) {
    return field.required ? { valid: false, reason: `Fill in: ${field.label}` } : { valid: true };
  }

  switch (field.kind) {
    case "short_text":
    case "long_text":
      return text ? { valid: true } : { valid: false, reason: `Fill in: ${field.label}` };

    case "url": {
      if (!text) return { valid: false, reason: `Fill in: ${field.label}` };
      try {
        const parsed = new URL(text);
        if (!["http:", "https:"].includes(parsed.protocol)) {
          return { valid: false, reason: `${field.label} needs to start with http:// or https://` };
        }
      } catch {
        return { valid: false, reason: `${field.label} doesn't look like a valid link.` };
      }
      return { valid: true };
    }

    case "choice": {
      const options = field.options ?? [];
      return options.includes(text)
        ? { valid: true }
        : { valid: false, reason: `Pick one of the options for: ${field.label}` };
    }

    case "file":
      if (!hasFile) return { valid: false, reason: `Add a file for: ${field.label}` };
      return checkFileKind(field, file!);

    case "text_or_file":
      // Either half satisfies it; whichever one is there has to be valid.
      if (hasFile) return checkFileKind(field, file!);
      return text ? { valid: true } : { valid: false, reason: `Fill in: ${field.label}` };

    default:
      return { valid: false, reason: `Unknown field type for: ${field.label}` };
  }
}

function checkFileKind(
  field: CapstoneField,
  file: { name?: string; type?: string }
): ValidationResult {
  const kinds = acceptFor(field);
  if (!fileMatchesKinds(file.name ?? "", file.type ?? "", kinds)) {
    return {
      valid: false,
      reason: `That file type doesn't work for ${field.label} — ${allowedFormatsSentence(kinds)}`,
    };
  }
  return { valid: true };
}

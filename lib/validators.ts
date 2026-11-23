import { QuizQuestion, QuizAnswer } from "@/lib/quiz-xp";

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

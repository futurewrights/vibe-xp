import { describe, it, expect } from "vitest";
import { validateCheckpoint } from "../lib/validators";
import { calcCheckpointXP, CheckpointConfig } from "../lib/checkpoint-xp";

const config: CheckpointConfig = {
  show: { prompt: "Does it meet your requirement?", options: ["yes", "partly", "no"], require_screenshot: true, xp: 5 },
  explain: { questions: ["Q1?", "Q2?", "Q3?"], xp_each: 5 },
  change: { tasks: ["Task A", "Task B"], xp: 5 },
  allow_extra_changes: true,
};

describe("validateCheckpoint", () => {
  it("fails when Show has no result", () => {
    const result = validateCheckpoint({}, "https://example.com/shot.png", config as unknown as Record<string, unknown>);
    expect(result.valid).toBe(false);
  });

  it("fails when Show is answered but the screenshot is missing", () => {
    const result = validateCheckpoint({ show: { result: "yes" } }, null, config as unknown as Record<string, unknown>);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("Screenshot");
  });

  it("passes with just Show complete — everything else is optional", () => {
    const result = validateCheckpoint(
      { show: { result: "yes" } },
      "https://example.com/shot.png",
      config as unknown as Record<string, unknown>
    );
    expect(result.valid).toBe(true);
  });

  it("doesn't require a screenshot when require_screenshot is false", () => {
    const noScreenshotConfig = { ...config, show: { ...config.show, require_screenshot: false } };
    const result = validateCheckpoint(
      { show: { result: "yes" } },
      null,
      noScreenshotConfig as unknown as Record<string, unknown>
    );
    expect(result.valid).toBe(true);
  });
});

describe("calcCheckpointXP", () => {
  it("awards full XP when every part is complete", () => {
    const xp = calcCheckpointXP(
      {
        show: { result: "yes" },
        explain: { answers: ["a1", "a2", "a3"] },
        change: { task: "Task A", plan: "plan", result: "matched", tested: "tested it" },
      },
      config,
      "https://example.com/shot.png"
    );
    expect(xp).toBe(25); // 5 (show) + 3*5 (explain) + 5 (change)
  });

  it("gives partial credit for partially-answered Explain questions", () => {
    const xp = calcCheckpointXP(
      {
        show: { result: "yes" },
        explain: { answers: ["a1", "a2", ""] },
        change: undefined,
      },
      config,
      "https://example.com/shot.png"
    );
    expect(xp).toBe(15); // 5 (show) + 2*5 (explain) + 0 (change incomplete)
  });

  it("awards 0 for Show when the screenshot is required but missing", () => {
    const xp = calcCheckpointXP(
      { show: { result: "yes" } },
      config,
      null
    );
    expect(xp).toBe(0);
  });

  it("never awards XP for extra_changes, regardless of content", () => {
    const withExtra = calcCheckpointXP(
      { show: { result: "yes" }, extra_changes: "I also did a bunch of other stuff" },
      config,
      "https://example.com/shot.png"
    );
    const withoutExtra = calcCheckpointXP(
      { show: { result: "yes" } },
      config,
      "https://example.com/shot.png"
    );
    expect(withExtra).toBe(withoutExtra);
  });

  it("requires every Change field to award Change's XP", () => {
    const xp = calcCheckpointXP(
      {
        show: { result: "yes" },
        change: { task: "Task A", plan: "plan", result: "", tested: "" }, // incomplete
      },
      config,
      "https://example.com/shot.png"
    );
    expect(xp).toBe(5); // show only
  });
});

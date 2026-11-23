import { describe, it, expect } from "vitest";
import { validateBuildLog } from "../lib/validators";

describe("validateBuildLog", () => {
  const config = {
    before_fields: ["change", "idea_source", "check_plan"],
    require_screenshot: true,
  };

  it("fails when there's no saved Before", () => {
    const result = validateBuildLog(
      { after: { result: "matched", action: "kept" } },
      "https://example.com/shot.png",
      config
    );
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("Before");
  });

  it("fails when After is missing", () => {
    const result = validateBuildLog(
      { before: { change: "x", idea_source: "ai", check_plan: "y" } },
      "https://example.com/shot.png",
      config
    );
    expect(result.valid).toBe(false);
  });

  it("passes with a full match and no 'because' needed", () => {
    const result = validateBuildLog(
      {
        before: { change: "x", idea_source: "ai", check_plan: "y" },
        after: { result: "matched", action: "kept" },
      },
      "https://example.com/shot.png",
      config
    );
    expect(result.valid).toBe(true);
  });

  it("fails when result is 'partly' and 'because' is missing", () => {
    const result = validateBuildLog(
      {
        before: { change: "x", idea_source: "ai", check_plan: "y" },
        after: { result: "partly", action: "nudged" },
      },
      "https://example.com/shot.png",
      config
    );
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("because");
  });

  it("fails when result is 'didnt_match' and 'because' is missing", () => {
    const result = validateBuildLog(
      {
        before: { change: "x", idea_source: "ai", check_plan: "y" },
        after: { result: "didnt_match", action: "undid" },
      },
      "https://example.com/shot.png",
      config
    );
    expect(result.valid).toBe(false);
  });

  it("passes when result is 'partly' and 'because' is filled", () => {
    const result = validateBuildLog(
      {
        before: { change: "x", idea_source: "ai", check_plan: "y" },
        after: { result: "partly", action: "nudged", because: "it was a bit off" },
      },
      "https://example.com/shot.png",
      config
    );
    expect(result.valid).toBe(true);
  });

  it("fails when a screenshot is required but missing", () => {
    const result = validateBuildLog(
      {
        before: { change: "x", idea_source: "ai", check_plan: "y" },
        after: { result: "matched", action: "kept" },
      },
      null,
      config
    );
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("Screenshot");
  });

  it("doesn't require a screenshot when require_screenshot is false", () => {
    const result = validateBuildLog(
      {
        before: { change: "x", idea_source: "ai", check_plan: "y" },
        after: { result: "matched", action: "kept" },
      },
      null,
      { ...config, require_screenshot: false }
    );
    expect(result.valid).toBe(true);
  });

  it("fails when an Explain section is configured but the answer is blank", () => {
    const result = validateBuildLog(
      {
        before: { change: "x", idea_source: "ai", check_plan: "y" },
        after: { result: "matched", action: "kept" },
        explain: { answer: "" },
      },
      "https://example.com/shot.png",
      { ...config, explain: { template: "This was in ___." } }
    );
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("Explain");
  });

  it("passes when Explain is configured and filled in", () => {
    const result = validateBuildLog(
      {
        before: { change: "x", idea_source: "ai", check_plan: "y" },
        after: { result: "matched", action: "kept" },
        explain: { answer: "This was in Button.tsx." },
      },
      "https://example.com/shot.png",
      { ...config, explain: { template: "This was in ___." } }
    );
    expect(result.valid).toBe(true);
  });
});

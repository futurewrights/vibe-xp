import { describe, it, expect } from "vitest";
import { resolveRatingXP } from "../lib/rating-xp";

const buildLogConfig = {
  explain: {
    template: "This was in ___.",
    rating_xp: { independent: 10, guided: 5, not_yet: 0 },
  },
};

describe("resolveRatingXP", () => {
  it("resolves build_log's explain part by level", () => {
    expect(resolveRatingXP("build_log", "explain", "guided", buildLogConfig)).toBe(5);
    expect(resolveRatingXP("build_log", "explain", "independent", buildLogConfig)).toBe(10);
    expect(resolveRatingXP("build_log", "explain", "not_yet", buildLogConfig)).toBe(0);
  });

  it("falls back to 0 for a level missing from the map (e.g. 'adaptive')", () => {
    expect(resolveRatingXP("build_log", "explain", "adaptive", buildLogConfig)).toBe(0);
  });

  it("returns 0 when there's no rating_xp map at all", () => {
    const noMapConfig = { explain: { template: "This was in ___." } };
    expect(resolveRatingXP("build_log", "explain", "guided", noMapConfig)).toBe(0);
  });

  it("returns 0 for a build_log part other than 'explain'", () => {
    expect(resolveRatingXP("build_log", "before", "guided", buildLogConfig)).toBe(0);
  });

  it("never returns XP for checkpoint, regardless of part or level", () => {
    const checkpointConfig = { explain: { rating_xp: { guided: 999 } } }; // even if shaped the same
    expect(resolveRatingXP("checkpoint", "show", "independent", checkpointConfig)).toBe(0);
    expect(resolveRatingXP("checkpoint", "explain_1", "independent", checkpointConfig)).toBe(0);
    expect(resolveRatingXP("checkpoint", "change", "independent", checkpointConfig)).toBe(0);
  });

  it("returns 0 when there's no level (e.g. an unrated part)", () => {
    expect(resolveRatingXP("build_log", "explain", null, buildLogConfig)).toBe(0);
  });
});

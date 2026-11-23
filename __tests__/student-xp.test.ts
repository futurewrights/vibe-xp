import { describe, it, expect, vi } from "vitest";

// getStudentXP goes through createServerClient(), which needs real Supabase
// env vars at import time. Mock the whole module so the test stays pure —
// no network, no database — while still exercising the real summation and
// level logic in lib/student-xp.ts and lib/levels.ts.
function fakeQuery(data: unknown[]) {
  const builder = {
    select: () => builder,
    eq: () => builder,
    in: () => builder,
    then: (resolve: (v: { data: unknown[]; error: null }) => void) => resolve({ data, error: null }),
  };
  return builder;
}

vi.mock("@/lib/supabase-server", () => ({
  createServerClient: vi.fn(),
}));

import { createServerClient } from "@/lib/supabase-server";
import { getStudentXP } from "@/lib/student-xp";

describe("getStudentXP", () => {
  it("sums xp_awarded + rating_xp across confirmed submissions, plus grants", async () => {
    vi.mocked(createServerClient).mockReturnValue({
      from: (table: string) => {
        if (table === "submissions") {
          return fakeQuery([
            { xp_awarded: 20, rating_xp: 5 }, // build_log + a rated Explain
            { xp_awarded: 25, rating_xp: 0 }, // checkpoint, unrated-XP-wise
          ]);
        }
        if (table === "manual_xp_grants") {
          return fakeQuery([{ xp: 10 }]);
        }
        throw new Error(`Unexpected table: ${table}`);
      },
    } as unknown as ReturnType<typeof createServerClient>);

    const result = await getStudentXP("student-1");
    expect(result.totalXp).toBe(60); // 20+5 + 25+0 + 10
    expect(result.levelInfo.name).toBe("Creator"); // 50 XP threshold
  });

  it("returns 0 and Builder level when there's nothing yet", async () => {
    vi.mocked(createServerClient).mockReturnValue({
      from: () => fakeQuery([]),
    } as unknown as ReturnType<typeof createServerClient>);

    const result = await getStudentXP("student-2");
    expect(result.totalXp).toBe(0);
    expect(result.levelInfo.name).toBe("Builder");
  });
});

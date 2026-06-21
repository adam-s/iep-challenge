import { describe, expect, it } from "vitest";
import {
  FLAG_IDEMPOTENCY_WINDOW_MS,
  findRecentFlagForGoal,
  flagWindowStart,
} from "./flag-idempotency";

const GOAL_A = "goal-a";
const GOAL_B = "goal-b";

function flag(id: string, daysAgo: number, goalId: string | undefined) {
  return {
    id,
    decidedAt: new Date(Date.now() - daysAgo * 86_400_000),
    metadata: goalId === undefined ? null : { goalId },
  };
}

describe("findRecentFlagForGoal", () => {
  it("returns null when there are no candidates", () => {
    expect(findRecentFlagForGoal([], GOAL_A)).toBeNull();
  });

  it("returns the in-window flag when it matches the goal", () => {
    const f = flag("f1", 2, GOAL_A);
    expect(findRecentFlagForGoal([f], GOAL_A)?.id).toBe("f1");
  });

  // The regression this whole helper exists for: same author flags goal A
  // on Monday, then tries to flag goal B on Wednesday. The route's SQL
  // filter (author + kind + window) sees the goal-A flag as a candidate;
  // the helper must reject it because the goalId doesn't match.
  it("ignores in-window flags on a DIFFERENT goal", () => {
    const goalAFlag = flag("f1", 2, GOAL_A);
    expect(findRecentFlagForGoal([goalAFlag], GOAL_B)).toBeNull();
  });

  it("returns the most-recent matching flag when several exist", () => {
    const older = flag("f-old", 6, GOAL_A);
    const newer = flag("f-new", 1, GOAL_A);
    // candidates arrive in arbitrary order; the helper sorts.
    expect(findRecentFlagForGoal([older, newer], GOAL_A)?.id).toBe("f-new");
    expect(findRecentFlagForGoal([newer, older], GOAL_A)?.id).toBe("f-new");
  });

  it("skips candidates with no goalId in metadata", () => {
    const missingMeta = flag("f1", 1, undefined);
    expect(findRecentFlagForGoal([missingMeta], GOAL_A)).toBeNull();
  });
});

describe("flagWindowStart", () => {
  it("returns exactly 7 days before now", () => {
    const now = new Date("2026-05-01T12:00:00Z");
    const start = flagWindowStart(now);
    expect(now.getTime() - start.getTime()).toBe(FLAG_IDEMPOTENCY_WINDOW_MS);
    expect(FLAG_IDEMPOTENCY_WINDOW_MS).toBe(7 * 86_400_000);
  });
});

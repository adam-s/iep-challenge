import { describe, expect, it } from "vitest";
import {
  AUTISM_STRATEGIES,
  type AutismStrategy,
  type AutismSupplement,
  missingNotIncludedRationales,
  unconsideredStrategies,
  validateAutismSupplement,
} from "./autism";

function emptySupplement(): AutismSupplement {
  return {
    strategies: Object.fromEntries(
      AUTISM_STRATEGIES.map((s) => [
        s,
        { considered: false, included: false },
      ]),
    ) as Record<AutismStrategy, AutismSupplement["strategies"][AutismStrategy]>,
    recordedAt: "",
  };
}

describe("autism supplement", () => {
  it("flags every strategy as unconsidered when nothing is recorded", () => {
    expect(unconsideredStrategies(null)).toEqual([...AUTISM_STRATEGIES]);
    const empty = emptySupplement();
    expect(unconsideredStrategies(empty)).toEqual([...AUTISM_STRATEGIES]);
  });

  it("flags considered-but-not-included strategies that lack a rationale", () => {
    const s = emptySupplement();
    s.strategies.futures_planning = { considered: true, included: false };
    s.strategies.communication_interventions = {
      considered: true,
      included: false,
      rationaleIfNotIncluded: "addressed in related-services package",
    };
    const missing = missingNotIncludedRationales(s);
    expect(missing).toContain("futures_planning");
    expect(missing).not.toContain("communication_interventions");
  });

  it("validates ok when all 11 considered and every excluded strategy has a rationale", () => {
    const s = emptySupplement();
    for (const k of AUTISM_STRATEGIES) {
      s.strategies[k] = {
        considered: true,
        included: true,
      };
    }
    s.strategies.in_home_and_community_based_training = {
      considered: true,
      included: false,
      rationaleIfNotIncluded: "Family declined; addressed via parent training instead.",
    };
    expect(validateAutismSupplement(s).ok).toBe(true);
  });

  it("validates not-ok when a strategy is unconsidered", () => {
    const s = emptySupplement();
    for (const k of AUTISM_STRATEGIES) {
      s.strategies[k] = { considered: true, included: true };
    }
    s.strategies.staff_to_student_ratio = { considered: false, included: false };
    const r = validateAutismSupplement(s);
    expect(r.ok).toBe(false);
    expect(r.unconsidered).toEqual(["staff_to_student_ratio"]);
  });
});

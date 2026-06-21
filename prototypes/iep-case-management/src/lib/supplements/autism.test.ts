import { describe, expect, it } from "vitest";
import {
  AUTISM_STRATEGIES,
  missingNotIncludedRationales,
  unconsideredStrategies,
  type AutismStrategy,
  type AutismSupplement,
} from "./autism";

function build(
  overrides: Partial<Record<AutismStrategy, {
    considered?: boolean;
    included?: boolean;
    rationaleIfNotIncluded?: string;
  }>>,
): AutismSupplement {
  const strategies = Object.fromEntries(
    AUTISM_STRATEGIES.map((s) => [
      s,
      {
        considered: overrides[s]?.considered ?? false,
        included: overrides[s]?.included ?? false,
        rationaleIfNotIncluded: overrides[s]?.rationaleIfNotIncluded,
      },
    ]),
  ) as AutismSupplement["strategies"];
  return { strategies, recordedAt: "" };
}

describe("unconsideredStrategies", () => {
  it("returns the full list when supplement is null", () => {
    expect(unconsideredStrategies(null)).toEqual([...AUTISM_STRATEGIES]);
  });
  it("returns only un-considered strategies", () => {
    const s = build({
      extended_educational_programming: { considered: true },
      teaching_strategies: { considered: true },
    });
    const unc = unconsideredStrategies(s);
    expect(unc).not.toContain("extended_educational_programming");
    expect(unc).not.toContain("teaching_strategies");
    expect(unc.length).toBe(AUTISM_STRATEGIES.length - 2);
  });
  it("returns empty list when all 11 are considered", () => {
    const s = build(
      Object.fromEntries(
        AUTISM_STRATEGIES.map((k) => [k, { considered: true }]),
      ) as never,
    );
    expect(unconsideredStrategies(s)).toEqual([]);
  });
});

describe("missingNotIncludedRationales (§89.1055(h))", () => {
  it("returns empty when supplement is null", () => {
    expect(missingNotIncludedRationales(null)).toEqual([]);
  });
  it("flags considered + not-included strategies with no rationale", () => {
    const s = build({
      futures_planning: { considered: true, included: false },
      teaching_strategies: {
        considered: true,
        included: false,
        rationaleIfNotIncluded: "covered under social skills support",
      },
    });
    const missing = missingNotIncludedRationales(s);
    expect(missing).toContain("futures_planning");
    expect(missing).not.toContain("teaching_strategies");
  });
  it("does NOT flag un-considered strategies (unconsideredStrategies covers them)", () => {
    const s = build({
      futures_planning: { considered: false },
    });
    expect(missingNotIncludedRationales(s)).not.toContain("futures_planning");
  });
  it("does NOT flag included strategies (rationale not required)", () => {
    const s = build({
      futures_planning: { considered: true, included: true },
    });
    expect(missingNotIncludedRationales(s)).not.toContain("futures_planning");
  });
});

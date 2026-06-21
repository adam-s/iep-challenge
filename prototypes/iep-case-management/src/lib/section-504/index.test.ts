import { describe, expect, it } from "vitest";
import {
  nextAnnualReviewDate,
  nextReevaluationDate,
  type Section504PlanInput,
  validatePlanForFinalization,
} from "./index";

function plan(overrides: Partial<Section504PlanInput> = {}): Section504PlanInput {
  return {
    studentId: "s-1",
    handicapBasis: "ADHD",
    majorLifeActivityLimited: "concentrating",
    accommodations: [
      { description: "Extended time on tests (1.5x)" },
      { description: "Preferential seating near front" },
    ],
    placementCommittee: [
      { personId: "p-1", role: "504 coordinator" },
      { personId: "p-2", role: "gen-ed teacher" },
      { personId: "p-3", role: "school counselor" },
    ],
    effectiveAt: "2026-01-15",
    ...overrides,
  };
}

describe("validatePlanForFinalization", () => {
  it("accepts a complete plan", () => {
    expect(validatePlanForFinalization(plan())).toEqual({ ok: true });
  });

  it("rejects when handicapBasis is missing", () => {
    const r = validatePlanForFinalization(plan({ handicapBasis: "" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reasons.join(" ")).toMatch(/handicapBasis/);
  });

  it("rejects when accommodations list is empty", () => {
    const r = validatePlanForFinalization(plan({ accommodations: [] }));
    expect(r.ok).toBe(false);
  });

  it("rejects when placement committee is too small", () => {
    const r = validatePlanForFinalization(
      plan({ placementCommittee: [{ personId: "p-1" }] }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reasons.join(" ")).toMatch(/group/);
  });

  it("flags accommodations with empty description", () => {
    const r = validatePlanForFinalization(
      plan({
        accommodations: [
          { description: "Extended time" },
          { description: "" },
        ],
      }),
    );
    expect(r.ok).toBe(false);
  });
});

describe("nextReevaluationDate", () => {
  it("returns 3 years out by default per §104.35(d) convention", () => {
    expect(nextReevaluationDate({ effectiveAt: "2026-01-15" })).toBe("2029-01-15");
  });
  it("respects district cadence override", () => {
    expect(nextReevaluationDate({ effectiveAt: "2026-01-15", cadenceYears: 1 })).toBe(
      "2027-01-15",
    );
  });
});

describe("nextAnnualReviewDate", () => {
  it("returns effective + 365 days", () => {
    expect(nextAnnualReviewDate({ effectiveAt: "2026-01-15" })).toBe("2027-01-15");
  });
});

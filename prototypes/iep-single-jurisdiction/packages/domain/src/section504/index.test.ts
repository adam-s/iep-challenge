import { describe, expect, it } from "vitest";
import {
  nextAnnualReviewDate,
  nextReevaluationDate,
  type Section504PlanInput,
  validatePlanForFinalization,
} from "./index";

function basePlan(over: Partial<Section504PlanInput> = {}): Section504PlanInput {
  return {
    studentId: "stu-1",
    handicapBasis: "ADHD substantially limits concentration",
    majorLifeActivityLimited: "learning",
    accommodations: [
      { description: "Preferential seating near the teacher" },
      { description: "Extended time on quizzes and tests" },
    ],
    placementCommittee: [
      { personId: "p-1", role: "teacher" },
      { personId: "p-2", role: "504_coordinator" },
    ],
    effectiveAt: "2026-09-01",
    ...over,
  };
}

describe("section 504 plan validation", () => {
  it("ok on a fully populated plan", () => {
    expect(validatePlanForFinalization(basePlan()).ok).toBe(true);
  });

  it("rejects empty handicap basis", () => {
    const r = validatePlanForFinalization(basePlan({ handicapBasis: " " }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reasons.join("\n")).toMatch(/handicap basis/i);
  });

  it("rejects a one-person committee", () => {
    const r = validatePlanForFinalization(
      basePlan({ placementCommittee: [{ personId: "p-1" }] }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reasons.join("\n")).toMatch(/§104\.35\(c\)\(3\)/);
  });

  it("rejects empty accommodation list", () => {
    const r = validatePlanForFinalization(basePlan({ accommodations: [] }));
    expect(r.ok).toBe(false);
  });

  it("rejects accommodation with empty description", () => {
    const r = validatePlanForFinalization(
      basePlan({ accommodations: [{ description: "" }] }),
    );
    expect(r.ok).toBe(false);
  });
});

describe("section 504 cadence helpers", () => {
  it("nextReevaluationDate adds 3 years by default", () => {
    expect(nextReevaluationDate({ effectiveAt: "2026-09-01" })).toBe(
      "2029-09-01",
    );
  });
  it("nextReevaluationDate respects cadence override", () => {
    expect(
      nextReevaluationDate({ effectiveAt: "2026-09-01", cadenceYears: 1 }),
    ).toBe("2027-09-01");
  });
  it("nextAnnualReviewDate adds 365 days", () => {
    expect(nextAnnualReviewDate({ effectiveAt: "2026-09-01" })).toBe(
      "2027-09-01",
    );
  });
});

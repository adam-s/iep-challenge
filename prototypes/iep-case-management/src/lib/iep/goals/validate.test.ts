import { describe, expect, it } from "vitest";
import {
  GOAL_FIELDS,
  type GoalRow,
  type ServicePlanRow,
  validateGoal,
  validateIepGoals,
  validateServiceGoalLinkage,
} from "./validate";
import { categorize, isAcceptableMethod } from "./measurement-methods";

/** A fully-valid goal row matching the seeded template shape (READING_FLUENCY_GOAL). */
function goodGoal(overrides: Partial<GoalRow> = {}): GoalRow {
  return {
    id: "g1",
    domain: "reading",
    timeframe: "By the end of the IEP year",
    conditions: "given an unfamiliar grade-level passage of 150–250 words",
    behavior: "will read aloud with prosody and accuracy",
    criterion: "at 110 words correct per minute (WCPM) in 4 of 5 weekly probes",
    baseline: "82 WCPM on grade-3 fall benchmark (DIBELS 8 ORF)",
    target: "110 WCPM, ≤ 5 errors/min, expressive prosody score ≥ 3",
    measurementMethod: "DIBELS 8 ORF probes, weekly",
    ...overrides,
  };
}

describe("validateGoal", () => {
  it("passes a fully-populated goal", () => {
    expect(validateGoal(goodGoal())).toEqual({ ok: true });
  });

  // OBL-011 — each of the seven required fields must reject missing/empty.
  for (const field of GOAL_FIELDS) {
    it(`flags missing ${field}`, () => {
      const result = validateGoal(goodGoal({ [field]: null } as Partial<GoalRow>));
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.missing).toContain(field);
    });

    it(`flags whitespace-only ${field}`, () => {
      // measurementMethod has its own length rule; "   " is empty-trimmed.
      const result = validateGoal(goodGoal({ [field]: "   " } as Partial<GoalRow>));
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.missing).toContain(field);
    });
  }

  it("reports multiple missing fields in one result", () => {
    const result = validateGoal(goodGoal({ criterion: "", target: "" }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.missing).toContain("criterion");
      expect(result.missing).toContain("target");
    }
  });

  it("rejects a one-word measurement method that doesn't match a category", () => {
    const result = validateGoal(goodGoal({ measurementMethod: "TBD" }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.missing).toContain("measurementMethod");
  });

  it("accepts a short categorized measurement method", () => {
    // "rubric" is short (6 chars) but is a categorized method — must pass.
    const result = validateGoal(goodGoal({ measurementMethod: "rubric" }));
    expect(result.ok).toBe(true);
  });
});

describe("validateServiceGoalLinkage", () => {
  const goals: GoalRow[] = [goodGoal({ id: "g1", domain: "reading" })];

  it("passes when every service covers a domain present in goals", () => {
    const services: ServicePlanRow[] = [
      { id: "s1", serviceType: "special_education", goalDomainCovered: ["reading"] },
    ];
    expect(validateServiceGoalLinkage(services, goals)).toEqual({ ok: true });
  });

  it("flags a service with an empty goalDomainCovered array", () => {
    const services: ServicePlanRow[] = [
      { id: "s1", serviceType: "special_education", goalDomainCovered: [] },
    ];
    const r = validateServiceGoalLinkage(services, goals);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.unlinkedServicePlanIds).toEqual(["s1"]);
  });

  it("flags a service whose covered domain isn't in the goal set", () => {
    const services: ServicePlanRow[] = [
      { id: "s2", serviceType: "speech_language", goalDomainCovered: ["speech_language"] },
    ];
    const r = validateServiceGoalLinkage(services, goals);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.unlinkedServicePlanIds).toEqual(["s2"]);
  });

  it("passes a service that covers multiple domains if any one matches", () => {
    const services: ServicePlanRow[] = [
      {
        id: "s3",
        serviceType: "special_education",
        goalDomainCovered: ["mathematics", "reading"],
      },
    ];
    expect(validateServiceGoalLinkage(services, goals)).toEqual({ ok: true });
  });
});

describe("validateIepGoals (rollup)", () => {
  it("ok=true only when every goal validates AND linkage validates", () => {
    const r = validateIepGoals({
      goals: [goodGoal()],
      servicePlans: [
        { id: "s1", serviceType: "special_education", goalDomainCovered: ["reading"] },
      ],
    });
    expect(r.ok).toBe(true);
    expect(r.perGoal).toHaveLength(1);
    expect(r.linkage.ok).toBe(true);
  });

  it("ok=false when one goal fails even if linkage is fine", () => {
    const r = validateIepGoals({
      goals: [goodGoal({ criterion: "" })],
      servicePlans: [
        { id: "s1", serviceType: "special_education", goalDomainCovered: ["reading"] },
      ],
    });
    expect(r.ok).toBe(false);
    expect(r.linkage.ok).toBe(true);
  });

  it("ok=false when linkage fails even if every goal is structurally fine", () => {
    const r = validateIepGoals({
      goals: [goodGoal()],
      servicePlans: [
        { id: "s1", serviceType: "special_education", goalDomainCovered: [] },
      ],
    });
    expect(r.ok).toBe(false);
    expect(r.perGoal.every((p) => p.result.ok)).toBe(true);
  });
});

describe("measurement-methods", () => {
  it("categorizes seeded free-text measurement methods", () => {
    expect(categorize("DIBELS 8 ORF probes, weekly")).toBe("probe");
    expect(categorize("Curriculum-based maze comprehension, biweekly")).toBe("curriculum_based_measure");
    expect(categorize("District writing rubric, monthly")).toBe("rubric");
    expect(categorize("M-COMP probes, weekly")).toBe("probe");
    expect(categorize("Structured-observation tally, biweekly")).toBe("observation");
    expect(categorize("ABC tally + duration data, daily")).toBe("observation");
  });

  it("returns null for uncategorized text", () => {
    expect(categorize("freeform note about progress")).toBeNull();
  });

  it("isAcceptableMethod accepts categorized text", () => {
    expect(isAcceptableMethod("rubric")).toBe(true);
  });

  it("isAcceptableMethod accepts uncategorized long-enough text", () => {
    expect(isAcceptableMethod("teacher notes weekly")).toBe(true);
  });

  it("isAcceptableMethod rejects short uncategorized text", () => {
    expect(isAcceptableMethod("TBD")).toBe(false);
    expect(isAcceptableMethod("note")).toBe(false);
  });

  it("isAcceptableMethod rejects empty/whitespace", () => {
    expect(isAcceptableMethod("")).toBe(false);
    expect(isAcceptableMethod("   ")).toBe(false);
    expect(isAcceptableMethod(null)).toBe(false);
  });
});

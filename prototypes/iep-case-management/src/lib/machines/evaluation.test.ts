import { describe, expect, it } from "vitest";
import {
  canTransitionTo,
  nextEvaluationState,
  prettyState,
  type EvaluationSnapshot,
} from "./evaluation";

function snap(overrides: Partial<EvaluationSnapshot> = {}): EvaluationSnapshot {
  return {
    state: "consent_pending",
    consentReceivedAt: null,
    reportDueAt: null,
    reportFinalizedAt: null,
    eligibilityDeterminedAt: null,
    eligibilityOutcome: null,
    assessmentsConducted: [],
    ...overrides,
  };
}

describe("nextEvaluationState", () => {
  it("requires consent before in_progress", () => {
    const r = nextEvaluationState(snap({ state: "consent_pending" }));
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/consent/i);
  });

  it("moves consent_pending → in_progress when consent recorded", () => {
    const r = nextEvaluationState(
      snap({ state: "consent_pending", consentReceivedAt: "2026-04-01" }),
    );
    expect(r.ok).toBe(true);
    expect(r.to).toBe("in_progress");
  });

  it("requires at least one assessment before report_drafted", () => {
    const r = nextEvaluationState(snap({ state: "in_progress" }));
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/assessment/i);
  });

  it("requires reportDueAt before report_finalized", () => {
    const r = nextEvaluationState(snap({ state: "report_drafted" }));
    expect(r.ok).toBe(false);
  });

  it("requires eligibilityOutcome before eligibility_determined", () => {
    const r = nextEvaluationState(snap({ state: "report_finalized" }));
    expect(r.ok).toBe(false);
  });

  it("succeeds report_finalized → eligibility_determined when outcome set", () => {
    const r = nextEvaluationState(
      snap({
        state: "report_finalized",
        eligibilityOutcome: "Eligible — SLD",
      }),
    );
    expect(r.ok).toBe(true);
    expect(r.to).toBe("eligibility_determined");
  });

  it("returns terminal for eligibility_determined", () => {
    const r = nextEvaluationState(snap({ state: "eligibility_determined" }));
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/terminal/i);
  });
});

describe("canTransitionTo", () => {
  it("only allows forward steps", () => {
    expect(canTransitionTo("consent_pending", "in_progress")).toBe(true);
    expect(canTransitionTo("in_progress", "consent_pending")).toBe(false);
    expect(canTransitionTo("report_drafted", "in_progress")).toBe(false);
  });
});

describe("prettyState", () => {
  it("returns readable labels", () => {
    expect(prettyState("consent_pending")).toBe("Consent pending");
    expect(prettyState("eligibility_determined")).toBe("Eligibility determined");
  });
});

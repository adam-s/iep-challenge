import { describe, expect, it } from "vitest";
import {
  canTransitionTo,
  EVALUATION_STATE_ORDER,
  type EvaluationSnapshot,
  type EvaluationState,
  nextEvaluationState,
  prettyEvaluationState,
} from "./machine";

function snap(over: Partial<EvaluationSnapshot> = {}): EvaluationSnapshot {
  return {
    state: "consent_pending",
    consentReceivedAt: null,
    reportDueAt: null,
    reportFinalizedAt: null,
    eligibilityDeterminedAt: null,
    eligibilityOutcome: null,
    assessmentsConducted: [],
    ...over,
  };
}

describe("nextEvaluationState — guards", () => {
  it("consent_pending blocks without consent", () => {
    const r = nextEvaluationState(snap({ state: "consent_pending" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/consent/i);
  });

  it("consent_pending → in_progress once consent recorded", () => {
    const r = nextEvaluationState(
      snap({
        state: "consent_pending",
        consentReceivedAt: "2026-03-01",
      }),
    );
    expect(r).toEqual({ ok: true, to: "in_progress" });
  });

  it("in_progress blocks without at least one assessment", () => {
    const r = nextEvaluationState(
      snap({ state: "in_progress", consentReceivedAt: "2026-03-01" }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/assessment/i);
  });

  it("in_progress → report_drafted with ≥1 assessment", () => {
    const r = nextEvaluationState(
      snap({
        state: "in_progress",
        consentReceivedAt: "2026-03-01",
        assessmentsConducted: [
          { kind: "psychological", instrument: "WISC-V" },
        ],
      }),
    );
    expect(r).toEqual({ ok: true, to: "report_drafted" });
  });

  it("report_drafted blocks without report-due-at", () => {
    const r = nextEvaluationState(
      snap({
        state: "report_drafted",
        consentReceivedAt: "2026-03-01",
        assessmentsConducted: [{ kind: "academic", instrument: "WJ-IV" }],
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/due date/i);
  });

  // OBL-006 / §300.305 — the team must complete a Review of Existing
  // Evaluation Data (REED) before finalizing the report. The guard fires
  // after reportDueAt: a report can be drafted while REED is in flight,
  // but cannot be finalized until at least one area decision is recorded.
  it("report_drafted blocks without REED area-decision (OBL-006)", () => {
    const r = nextEvaluationState(
      snap({
        state: "report_drafted",
        consentReceivedAt: "2026-03-01",
        reportDueAt: "2026-05-15",
        assessmentsConducted: [{ kind: "academic", instrument: "WJ-IV" }],
        reedAreas: null,
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/REED.*OBL-006/);
  });

  it("report_drafted blocks with empty reedAreas (OBL-006)", () => {
    const r = nextEvaluationState(
      snap({
        state: "report_drafted",
        consentReceivedAt: "2026-03-01",
        reportDueAt: "2026-05-15",
        assessmentsConducted: [{ kind: "academic", instrument: "WJ-IV" }],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        reedAreas: {} as any,
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/REED.*OBL-006/);
  });

  it("report_drafted → report_finalized once REED area-decision is recorded", () => {
    const r = nextEvaluationState(
      snap({
        state: "report_drafted",
        consentReceivedAt: "2026-03-01",
        reportDueAt: "2026-05-15",
        assessmentsConducted: [{ kind: "academic", instrument: "WJ-IV" }],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        reedAreas: {
          cognitive: { decision: "no_additional_data_needed" },
        } as any,
      }),
    );
    expect(r).toEqual({ ok: true, to: "report_finalized" });
  });

  it("report_finalized blocks on empty eligibility outcome", () => {
    const r = nextEvaluationState(
      snap({
        state: "report_finalized",
        consentReceivedAt: "2026-03-01",
        reportDueAt: "2026-05-15",
        assessmentsConducted: [{ kind: "academic", instrument: "WJ-IV" }],
        eligibilityOutcome: "   ",
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/eligibility outcome/i);
  });

  it("report_finalized → eligibility_determined when outcome is recorded", () => {
    const r = nextEvaluationState(
      snap({
        state: "report_finalized",
        consentReceivedAt: "2026-03-01",
        reportDueAt: "2026-05-15",
        assessmentsConducted: [{ kind: "academic", instrument: "WJ-IV" }],
        eligibilityOutcome: "Eligible — Learning Disability",
      }),
    );
    expect(r).toEqual({ ok: true, to: "eligibility_determined" });
  });

  it("eligibility_determined is terminal", () => {
    const r = nextEvaluationState(snap({ state: "eligibility_determined" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/terminal/i);
  });
});

describe("canTransitionTo", () => {
  it("only the next state in order is valid", () => {
    const pairs: Array<[EvaluationState, EvaluationState, boolean]> = [
      ["consent_pending", "in_progress", true],
      ["consent_pending", "report_drafted", false],
      ["in_progress", "report_drafted", true],
      ["report_drafted", "report_finalized", true],
      ["report_finalized", "eligibility_determined", true],
      ["eligibility_determined", "consent_pending", false],
    ];
    for (const [from, to, expected] of pairs) {
      expect(canTransitionTo(from, to)).toBe(expected);
    }
  });
});

describe("prettyEvaluationState + EVALUATION_STATE_ORDER", () => {
  it("renders every enum value", () => {
    for (const s of EVALUATION_STATE_ORDER) {
      expect(prettyEvaluationState(s)).toBeTruthy();
    }
  });
  it("order is forward-only", () => {
    expect(EVALUATION_STATE_ORDER).toEqual([
      "consent_pending",
      "in_progress",
      "report_drafted",
      "report_finalized",
      "eligibility_determined",
    ]);
  });
});

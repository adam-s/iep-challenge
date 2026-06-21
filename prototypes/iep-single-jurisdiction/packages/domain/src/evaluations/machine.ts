/**
 * Evaluation lifecycle — five forward-only states matching the
 * `evaluation_state` Postgres enum:
 *
 *   consent_pending → in_progress → report_drafted → report_finalized
 *                                                         → eligibility_determined
 *
 * Each transition carries a guard that the snapshot must satisfy:
 *   - consent_pending → in_progress: requires consentReceivedAt
 *   - in_progress → report_drafted: requires ≥1 assessment recorded
 *   - report_drafted → report_finalized: requires reportDueAt
 *     AND a REED with ≥1 §300.305 area decision recorded (OBL-006)
 *   - report_finalized → eligibility_determined: requires eligibilityOutcome
 *
 * Backward transitions are not allowed in v1 — corrections happen by
 * editing the existing state's data and re-firing the same forward
 * transition.
 */

import { REED_DECISIONS, type ReedAreasMetadata } from "./reed-areas";
import type { Machine } from "../machine";

export const EVALUATION_STATE_ORDER = [
  "consent_pending",
  "in_progress",
  "report_drafted",
  "report_finalized",
  "eligibility_determined",
] as const;

export type EvaluationState = (typeof EVALUATION_STATE_ORDER)[number];

export interface EvaluationSnapshot {
  state: EvaluationState;
  consentReceivedAt: Date | string | null;
  reportDueAt: Date | string | null;
  reportFinalizedAt: Date | string | null;
  eligibilityDeterminedAt: Date | string | null;
  eligibilityOutcome: string | null;
  assessmentsConducted: ReadonlyArray<{ kind: string; instrument: string }>;
  /**
   * §300.305 / OBL-006 — per-area decisions from the team's REED. Null
   * when no REED has been recorded yet for this evaluation. Required for
   * report_drafted → report_finalized: the team cannot finalize a report
   * without first reviewing existing evaluation data and recording at
   * least one area decision (cognitive, academic, behavioral, motor,
   * communication, health, or vocational).
   */
  reedAreas?: ReedAreasMetadata | null;
}

function hasAnyReedDecision(
  reedAreas: ReedAreasMetadata | null | undefined,
): boolean {
  if (!reedAreas) return false;
  const valid = REED_DECISIONS as readonly string[];
  return Object.values(reedAreas).some(
    (entry) => entry?.decision && valid.includes(entry.decision),
  );
}

// Forward-only machine: consent_pending is the entry state and is never
// a transition target. The narrower type lets call sites (ActButton intent,
// etc.) prove that they cover every reachable destination.
export type EvaluationTransitionTarget = Exclude<EvaluationState, "consent_pending">;

export type TransitionResult =
  | { ok: true; to: EvaluationTransitionTarget }
  | { ok: false; reason: string };

/**
 * The evaluation lifecycle has only one event — "advance to the next
 * forward state, if the snapshot's guard is satisfied." Modeling it
 * explicitly lets this machine share the uniform `Machine.next(snap,
 * event, deps)` shape with discipline/PWN/transfer/ARD. There is no
 * backward transition.
 */
export type EvaluationEvent = { type: "advance" };

const EVALUATION_STATE_LABEL: Record<EvaluationState, string> = {
  consent_pending: "Consent pending",
  in_progress: "In progress",
  report_drafted: "Report drafted",
  report_finalized: "Report finalized",
  eligibility_determined: "Eligibility determined",
};

const NEXT: Record<
  EvaluationState,
  | {
      to: EvaluationTransitionTarget;
      guard: (s: EvaluationSnapshot) => string | null;
    }
  | null
> = {
  consent_pending: {
    to: "in_progress",
    guard: (s) =>
      s.consentReceivedAt
        ? null
        : "Parental consent must be received before testing begins.",
  },
  in_progress: {
    to: "report_drafted",
    guard: (s) =>
      s.assessmentsConducted.length > 0
        ? null
        : "Record at least one completed assessment before drafting the report.",
  },
  report_drafted: {
    to: "report_finalized",
    guard: (s) => {
      if (!s.reportDueAt) {
        return "Set the report due date before finalizing.";
      }
      if (!hasAnyReedDecision(s.reedAreas)) {
        return "Capture a REED (§300.305 review of existing evaluation data) with at least one area decision before finalizing the report (OBL-006).";
      }
      return null;
    },
  },
  report_finalized: {
    to: "eligibility_determined",
    guard: (s) =>
      s.eligibilityOutcome && s.eligibilityOutcome.trim().length > 0
        ? null
        : "Record the eligibility outcome before closing the evaluation.",
  },
  eligibility_determined: null,
};

export function nextEvaluationState(
  s: EvaluationSnapshot,
): TransitionResult {
  const move = NEXT[s.state];
  if (!move) {
    return {
      ok: false,
      reason:
        "Evaluation is in a terminal state and cannot transition further.",
    };
  }
  const reason = move.guard(s);
  if (reason) return { ok: false, reason };
  return { ok: true, to: move.to };
}

export function canTransitionTo(
  from: EvaluationState,
  to: EvaluationState,
): boolean {
  return NEXT[from]?.to === to;
}

export function prettyEvaluationState(s: EvaluationState): string {
  switch (s) {
    case "consent_pending":
      return "Consent pending";
    case "in_progress":
      return "In progress";
    case "report_drafted":
      return "Report drafted";
    case "report_finalized":
      return "Report finalized";
    case "eligibility_determined":
      return "Eligibility determined";
  }
}

export const EVALUATION_TYPE_LABEL: Record<string, string> = {
  initial_fie: "Initial FIE",
  reevaluation: "Triennial reevaluation",
  section_504_evaluation: "§504 evaluation",
};

/* ============================================================================
 * Machine adapter — see packages/domain/src/machine.ts for the contract.
 * ========================================================================== */

export const evaluationsMachine: Machine<
  EvaluationSnapshot,
  EvaluationEvent
> = {
  id: "evaluations",
  label: "Evaluation lifecycle",
  stateOrder: EVALUATION_STATE_ORDER,
  stateLabel: EVALUATION_STATE_LABEL,
  next: (snapshot) => {
    const r = nextEvaluationState(snapshot);
    if (!r.ok) return { ok: false, reason: r.reason };
    return { ok: true, snapshot: { ...snapshot, state: r.to } };
  },
  getState: (snap) => snap.state,
};

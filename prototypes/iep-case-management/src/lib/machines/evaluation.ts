/**
 * Evaluation lifecycle (ADR-0006, OBL-001, OBL-005).
 *
 * Five states matching `evaluationStateEnum`:
 *   consent_pending → in_progress → report_drafted → report_finalized
 *                                                          → eligibility_determined
 *
 * Each transition has guards:
 *   - consent_pending → in_progress: requires `consentReceivedAt`
 *   - in_progress → report_drafted: requires ≥1 assessment in `assessmentsConducted`
 *   - report_drafted → report_finalized: requires `reportDueAt` (deadline known)
 *   - report_finalized → eligibility_determined: requires `eligibilityOutcome` set
 *
 * Backward transitions are not allowed in v1 — corrections are made by
 * editing the existing state's data and re-firing the forward transition.
 */

export type EvaluationState =
  | "consent_pending"
  | "in_progress"
  | "report_drafted"
  | "report_finalized"
  | "eligibility_determined";

export interface EvaluationSnapshot {
  state: EvaluationState;
  consentReceivedAt: Date | string | null;
  reportDueAt: Date | string | null;
  reportFinalizedAt: Date | string | null;
  eligibilityDeterminedAt: Date | string | null;
  eligibilityOutcome: string | null;
  assessmentsConducted: Array<{ kind: string; instrument: string }>;
}

export interface TransitionResult {
  ok: boolean;
  to?: EvaluationState;
  reason?: string;
}

const NEXT: Record<
  EvaluationState,
  { to: EvaluationState; guard: (s: EvaluationSnapshot) => string | null } | null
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
    guard: (s) =>
      s.reportDueAt
        ? null
        : "Set the report due date before finalizing.",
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
      reason: "Evaluation is in a terminal state and cannot transition further.",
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

export const EVALUATION_STATE_ORDER: EvaluationState[] = [
  "consent_pending",
  "in_progress",
  "report_drafted",
  "report_finalized",
  "eligibility_determined",
];

export function prettyState(s: EvaluationState): string {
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

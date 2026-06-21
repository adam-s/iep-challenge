/**
 * Human-readable labels for ARD-machine vocabulary. The persisted
 * values (`proposed`, `notice_pending`, `lea_representative`, `agree`)
 * are the right things to switch on, but they're jargon in the UI.
 * These helpers produce operator-facing labels.
 *
 * Lives in @iep/domain/machines because the vocabularies are owned by
 * the machine — every new state, role, or posture added to the chart
 * or types should ship with a label here. Centralizing the maps means
 * a chart rename in machine.ts doesn't leave stale strings in
 * `apps/web` UI.
 */

import type { ARDParticipant, ARDRequiredRole, ARDState } from "./machine";

const STATE_LABELS: Record<ARDState, string> = {
  proposed: "Proposed",
  notice_pending: "Notice period (5 school days)",
  in_meeting: "In meeting",
  reconciled: "Reconciled",
  recess_pending: "10-day recess",
  adjourned_recording: "Adjourned — recording",
  forced_implementation: "Forced implementation",
  "finalized.locked": "Finalized",
  "finalized.amendment_drafting": "Finalized — amendment drafting",
  "finalized.amendment_signed": "Finalized — amendment signed",
};

const ROLE_LABELS: Record<ARDRequiredRole, string> = {
  lea_representative: "LEA representative",
  gen_ed_teacher: "Gen-ed teacher",
  special_ed_teacher: "Special-ed teacher",
  evaluator: "Evaluator",
  parent: "Parent / guardian",
  transition_designee: "Transition designee",
  related_service_provider: "Related-service provider",
  interpreter: "Interpreter",
  advocate: "Advocate",
  other: "Other",
};

type Posture = NonNullable<ARDParticipant["agreement"]>;

const POSTURE_LABELS: Record<Posture, string> = {
  agree: "Agree",
  disagree: "Disagree",
  agree_with_exceptions: "Agree w/ exceptions",
};

/**
 * Return the operator-facing label for an ARD state. Falls back to the
 * raw value if the input doesn't match a known state — keeps unknown /
 * future states visible instead of silently swallowed.
 */
export function humanizeArdState(state: string): string {
  return STATE_LABELS[state as ARDState] ?? state;
}

/**
 * Return the operator-facing label for an ARDRequiredRole. Falls back
 * to the raw value when unknown (forward-compatibility with future
 * required-role additions).
 */
export function humanizeArdRole(role: string): string {
  return ROLE_LABELS[role as ARDRequiredRole] ?? role;
}

/**
 * Return the operator-facing label for a signature agreement posture.
 */
export function humanizeAgreementPosture(posture: string): string {
  return POSTURE_LABELS[posture as Posture] ?? posture;
}

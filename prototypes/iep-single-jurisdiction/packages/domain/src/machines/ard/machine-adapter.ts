// ARD lifecycle adapter to the unified `Machine` interface in
// `@iep/domain`. Wraps the xstate-backed transition helpers so the ARD
// machine has the same outside shape as the hand-rolled reducers
// (discipline / evaluations / pwn / transfer). The xstate machine
// itself is untouched; this is just the shape adapter.

import type { Machine, MachineDeps } from "../../machine";
import {
  type ARDContext,
  type ARDEvent,
  type ARDSubtype,
  stringifyState,
} from "./machine";
import {
  type ArdSnapshot,
  currentStateLabel,
  initialArdSnapshot,
  nextArdSnapshot,
} from "./transition";

export interface ArdInit {
  meetingId: string;
  subtype: ARDSubtype;
  participants?: ARDContext["participants"];
  requiredRoles?: ARDContext["requiredRoles"];
}

// Top-level states in chart order; the dotted-leaf labels for
// `finalized.*` are written by `stringifyState` at read time.
const ARD_STATE_ORDER = [
  "proposed",
  "notice_pending",
  "in_meeting",
  "reconciled",
  "recess_pending",
  "adjourned_recording",
  "forced_implementation",
  "finalized.locked",
  "finalized.amendment_drafting",
  "finalized.amendment_signed",
] as const;

const ARD_STATE_LABEL: Record<string, string> = {
  proposed: "Proposed",
  notice_pending: "Notice pending",
  in_meeting: "In meeting",
  reconciled: "Reconciled",
  recess_pending: "Recess pending",
  adjourned_recording: "Adjourned — recording",
  forced_implementation: "Forced implementation",
  "finalized.locked": "Finalized (locked)",
  "finalized.amendment_drafting": "Finalized — amendment drafting",
  "finalized.amendment_signed": "Finalized — amendment signed",
};

export const ardMachine: Machine<ArdSnapshot, ARDEvent, ArdInit> = {
  id: "ard-lifecycle",
  label: "ARD lifecycle",
  stateOrder: ARD_STATE_ORDER,
  stateLabel: ARD_STATE_LABEL,
  init: (input) => initialArdSnapshot(input),
  next: (snapshot, event, _deps: MachineDeps) => {
    try {
      const nextSnap = nextArdSnapshot(snapshot, event);
      return { ok: true, snapshot: nextSnap };
    } catch (err) {
      return { ok: false, reason: (err as Error).message };
    }
  },
  getState: (snapshot) => currentStateLabel(snapshot),
};

// Re-export the state-stringifier so the visualization layer can keep
// importing it from a single place if it switches to the adapter.
export { stringifyState };

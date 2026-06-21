// IEP edit lifecycle gate.
//
// The IEP body is editable in-place only while the ARD that drafted
// it is still convening or drafting. Once the team adjourns into
// signatures (reconciled / adjourned_recording), any change must go
// through the amendment flow — otherwise signatures collected on a
// prior body can be invalidated silently.
//
// The state names below MUST track plugins/iep-meeting/src/ardFlow.ts.
// If iep-meeting renames or splits a state, update this set in the
// same commit; misalignment lets Casey edit a finalized IEP without
// filing an amendment (data-integrity hole).
//
// Why this lives in plugin-iep, not plugin-iep-meeting: the IEP
// plugin OWNS the artifact's editability. iep-meeting owns the
// lifecycle states; iep owns the rule "in these states, my body is
// editable in place." The two plugins agree by convention, with this
// constant as the seam.

import type { Workflow, WorkflowApi } from "@plugin/workflow";

const EDITABLE_ARD_STATES: ReadonlySet<string> = new Set([
  "proposed",
  "notice_pending",
  "in_meeting",
  "recess_pending",
]);

// Signing is only valid once the team has adjourned to signature
// collection. Before that (during drafting) signatures would land on
// an unfinished body; after that (active / superseded) the IEP is
// in force and additional signatures don't apply (amendments collect
// their own signatures on the amendment artifact).
const SIGNABLE_ARD_STATES: ReadonlySet<string> = new Set([
  "adjourned_recording",
]);

// IEP-bearing workflow types. Both `ard` (initial / amendment ARD)
// and `annual_review` carry an IEP body through the same lifecycle.
const IEP_WORKFLOW_TYPES: ReadonlySet<string> = new Set([
  "ard",
  "annual_review",
]);

function pickIepWorkflows(
  workflows: WorkflowApi,
  matterId: string,
): readonly Workflow[] {
  return workflows
    .listWorkflowsForMatter(matterId)
    .filter((w) => IEP_WORKFLOW_TYPES.has(w.type));
}

// True iff this matter has an open ARD/annual-review workflow whose
// state permits in-place editing of the IEP body.
//
// Returns false when: no IEP-bearing workflow exists yet (Casey has
// to open an ARD first); OR all such workflows have advanced past
// the draft window (active / superseded / forced — amendment-only).
export function isIepEditable(
  workflows: WorkflowApi,
  matterId: string,
): boolean {
  for (const wf of pickIepWorkflows(workflows, matterId)) {
    if (EDITABLE_ARD_STATES.has(wf.state)) return true;
  }
  return false;
}

// True iff this matter has an open ARD/annual-review workflow whose
// state is collecting signatures. Mirror of isIepEditable for the
// sign verb; gates Pat/Casey/Sam/Priya from signing prematurely
// (drafting) or after-the-fact (active).
export function isIepSignable(
  workflows: WorkflowApi,
  matterId: string,
): boolean {
  for (const wf of pickIepWorkflows(workflows, matterId)) {
    if (SIGNABLE_ARD_STATES.has(wf.state)) return true;
  }
  return false;
}

// True iff a SPECIFIC ARD's state is the signature-collection state. Used
// by iep.openSigning to provision signatures only for an ARD that has
// genuinely adjourned to signing — a state precondition that bounds the
// action's open (sibling-dispatch) policy.
export function isArdInSigningState(state: string): boolean {
  return SIGNABLE_ARD_STATES.has(state);
}

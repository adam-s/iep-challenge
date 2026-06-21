/**
 * Lifecycle specs + the tree builder for the State-timeline tab. A spec is the
 * ordered happy-path of a workflow type (state → label) plus its off-path
 * terminals; it turns a workflow's CURRENT state into done/active/future steps
 * (and a terminal/denied end). The state strings match the xstate machines.
 *
 * This is display/ordering data the caseload surface owns for now; if it grows,
 * each plugin's -common could export its own spec and register it here.
 */
import type { DeadlineView, WorkflowSignatureView, WorkflowTreeNode, WorkflowTreeStatus } from "@keystone/plugin-caseload-common";

/** The ARD step that collects signatures — the state gated by the signature roster. */
const SIGNING_STATE = "adjourned_recording";

/** A short, locale-stable date for a node subtitle — "Jun 10, 2026". */
function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

interface LifecycleSpec {
  readonly label: string;
  readonly steps: readonly { readonly state: string; readonly label: string }[];
  readonly terminals?: readonly { readonly state: string; readonly label: string; readonly denied?: boolean }[];
}

const LIFECYCLE_SPECS: Readonly<Record<string, LifecycleSpec>> = {
  evaluation: {
    label: "Evaluation",
    steps: [
      { state: "proposed", label: "Proposed" },
      { state: "reed_in_progress", label: "REED in progress" },
      { state: "consent_pending", label: "Consent" },
      { state: "testing", label: "Testing" },
      { state: "report_ready", label: "Report" },
      { state: "eligibility_handoff", label: "To eligibility" },
    ],
    terminals: [
      { state: "no_additional_data_needed", label: "No new data needed" },
      { state: "consent_refused", label: "Consent refused", denied: true },
      { state: "withdrawn", label: "Withdrawn", denied: true },
    ],
  },
  consent: {
    label: "Parent consent",
    steps: [
      { state: "requested", label: "Requested" },
      { state: "granted", label: "Granted" },
    ],
    terminals: [
      { state: "refused", label: "Refused", denied: true },
      { state: "revoked", label: "Revoked", denied: true },
    ],
  },
  eligibility: {
    label: "Eligibility",
    steps: [
      { state: "pending", label: "Pending" },
      { state: "in_meeting", label: "Meeting" },
      { state: "eligible", label: "Eligible" },
    ],
    terminals: [
      { state: "not_eligible", label: "Not eligible", denied: true },
      { state: "withdrawn", label: "Withdrawn", denied: true },
    ],
  },
  ard: {
    label: "ARD / IEP",
    steps: [
      { state: "proposed", label: "Proposed" },
      { state: "notice_pending", label: "Notice" },
      { state: "in_meeting", label: "Meeting" },
      { state: "reconciled", label: "Reconciled" },
      { state: "adjourned_recording", label: "Collecting signatures" },
      { state: "active", label: "In effect" },
    ],
    terminals: [
      { state: "recess_pending", label: "In recess" },
      { state: "forced_implementation", label: "Forced implementation" },
      // §300.300 partial consent — the accepted portions are in force.
      { state: "active_with_exceptions", label: "In effect — with exceptions" },
      // The family declined the proposed IEP; a new cycle (or due process) follows.
      { state: "rejected", label: "Declined", denied: true },
      // A superseded IEP completed its cycle and was replaced — done, not failed.
      { state: "superseded", label: "Superseded" },
    ],
  },
  amendment: {
    label: "Amendment",
    steps: [
      { state: "requested", label: "Requested" },
      { state: "under_review", label: "Under review" },
      { state: "applied", label: "Applied" },
    ],
    terminals: [
      { state: "routed_to_meeting", label: "Routed to meeting" },
      { state: "withdrawn", label: "Withdrawn", denied: true },
    ],
  },
};

/**
 * Tiebreak order — when two workflows started at the same instant (e.g. same-instant
 * seed writes), fall back to the canonical IDEA sequence (others to the end). Top-level
 * order is primarily by START TIME (see buildWorkflowTree); this only breaks ties.
 */
const TYPE_ORDER = ["evaluation", "consent", "eligibility", "ard", "amendment"];
const orderOf = (type: string): number => {
  const i = TYPE_ORDER.indexOf(type);
  return i === -1 ? TYPE_ORDER.length : i;
};

function node(
  id: string,
  title: string,
  status: WorkflowTreeStatus,
  extra?: {
    detail?: string;
    signatures?: readonly WorkflowSignatureView[];
    deadline?: DeadlineView;
    flag?: { readonly label: string };
    children?: readonly WorkflowTreeNode[];
  },
): WorkflowTreeNode {
  return {
    id,
    title,
    status,
    ...(extra?.detail !== undefined ? { detail: extra.detail } : {}),
    ...(extra?.signatures !== undefined ? { signatures: extra.signatures } : {}),
    ...(extra?.deadline !== undefined ? { deadline: extra.deadline } : {}),
    ...(extra?.flag !== undefined ? { flag: extra.flag } : {}),
    ...(extra?.children !== undefined && extra.children.length > 0 ? { children: extra.children } : {}),
  };
}

/**
 * The out-of-sequence heads-up. Top-level order is by START TIME, so a workflow can
 * sit ABOVE one it canonically depends on (the Riley case: an ARD started before the
 * evaluation it should follow). Flag a workflow when a CANONICALLY-EARLIER stage on
 * the same matter started LATER than it did — naming the earliest such prerequisite.
 */
function outOfSequenceFlag(
  wf: { readonly id: string; readonly type: string; readonly createdAt: string },
  all: readonly { readonly id: string; readonly type: string; readonly createdAt: string }[],
): { readonly label: string } | undefined {
  if (orderOf(wf.type) >= TYPE_ORDER.length) return undefined; // unknown type — no canonical position
  let prereq: { readonly type: string } | undefined;
  for (const p of all) {
    if (p.id === wf.id) continue;
    if (orderOf(p.type) < orderOf(wf.type) && p.createdAt > wf.createdAt) {
      if (prereq === undefined || orderOf(p.type) < orderOf(prereq.type)) prereq = p;
    }
  }
  if (prereq === undefined) return undefined;
  const label = LIFECYCLE_SPECS[prereq.type]?.label ?? prereq.type;
  return { label: `Started before ${label.toLowerCase()}` };
}

/** "2 of 3 signed" — the glanceable gate count for the signing step's subtitle. */
function signedCount(sigs: readonly WorkflowSignatureView[]): string {
  return `${String(sigs.filter((s) => s.signed).length)} of ${String(sigs.length)} signed`;
}

/**
 * Build the matter's workflows into a StateTimeline tree (each workflow → its
 * lifecycle steps). `signaturesByWorkflowId` carries the IEP signature roster for
 * an ARD, attached to its signature-collection step (the gate before "In effect").
 * `deadlinesByWorkflowId` carries a compliance deadline (e.g. the active IEP's
 * annual review) attached to the workflow's top node — its due date shows in the
 * subtitle, its tone in the detail pane.
 */
export function buildWorkflowTree(
  workflows: readonly { readonly id: string; readonly type: string; readonly state: string; readonly createdAt: string }[],
  signaturesByWorkflowId: ReadonlyMap<string, readonly WorkflowSignatureView[]> = new Map(),
  deadlinesByWorkflowId: ReadonlyMap<string, DeadlineView> = new Map(),
): WorkflowTreeNode[] {
  // Top-level workflows read top-to-bottom in START order — the timeline is mostly
  // for seeing WHERE WE ARE, and parallel tracks (a parent signing while staff work
  // another stage) sit by when each began, not by a canonical type order. Ties
  // (same-instant writes) fall back to the IDEA sequence, then id — always deterministic.
  const sorted = [...workflows].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || orderOf(a.type) - orderOf(b.type) || a.id.localeCompare(b.id),
  );
  return sorted.map((wf) => {
    const spec = LIFECYCLE_SPECS[wf.type];
    if (spec === undefined) return node(wf.id, wf.type, "active", { detail: wf.state });

    // The signature roster for this workflow's signing step (empty unless it has one).
    const sigs = signaturesByWorkflowId.get(wf.id);
    const signingExtra = (state: string): { signatures?: readonly WorkflowSignatureView[]; detail?: string } =>
      state === SIGNING_STATE && sigs !== undefined && sigs.length > 0 ? { signatures: sigs, detail: signedCount(sigs) } : {};

    // A compliance deadline on the workflow's top node — overrides the step-label
    // subtitle with the due date (the actionable thing once the IEP is in effect).
    const deadline = deadlinesByWorkflowId.get(wf.id);
    const deadlineExtra = deadline !== undefined ? { deadline, detail: `${deadline.label} due ${shortDate(deadline.dueDate)}` } : {};

    // The out-of-sequence heads-up (computed against ALL the matter's workflows).
    const flag = outOfSequenceFlag(wf, sorted);
    const flagExtra = flag !== undefined ? { flag } : {};

    const terminal = spec.terminals?.find((t) => t.state === wf.state);
    if (terminal !== undefined) {
      const children = spec.steps.map((s) => node(`${wf.id}:${s.state}`, s.label, "done", signingExtra(s.state)));
      children.push(node(`${wf.id}:${terminal.state}`, terminal.label, terminal.denied === true ? "denied" : "terminal"));
      return node(wf.id, spec.label, terminal.denied === true ? "denied" : "terminal", { detail: terminal.label, ...deadlineExtra, ...flagExtra, children });
    }

    const idx = spec.steps.findIndex((s) => s.state === wf.state);
    if (idx === -1) return node(wf.id, spec.label, "active", { detail: wf.state }); // unknown state — flat

    const lastIdx = spec.steps.length - 1;
    const children = spec.steps.map((s, i) =>
      node(`${wf.id}:${s.state}`, s.label, i < idx ? "done" : i === idx ? (i === lastIdx ? "terminal" : "active") : "future", signingExtra(s.state)),
    );
    return node(wf.id, spec.label, idx === lastIdx ? "terminal" : "active", { detail: spec.steps[idx]!.label, ...deadlineExtra, ...flagExtra, children });
  });
}

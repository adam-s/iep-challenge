// buildWorkflowStateTree — pure derivation:
//   (workflow, deps) → readonly TimelineNode[]
//
// The shape every per-machine "tree builder" was going to need is
// the same: walk the workflow's LIFECYCLE_SPECS entry, emit one row
// per sequence step, mark the current state active, mark past steps
// done, mark future steps future. Branch states (off-path finals
// like `withdrawn` / `consent_refused` / `forced_implementation`)
// emit AFTER the linear-past prefix as a terminal row.
//
// This is the data-driven Step 2 + 4 of §9 collapsed: every
// workflow type runs through the same code path because the
// per-machine vocabulary already lives in LIFECYCLE_SPECS.
//
// Pure. No xstate, no DB. Inputs: the workflow row + deps.
// Output: TimelineNode[] for @plugin/ui's StateTimeline.

import type { TimelineNode, TimelineNodeStatus } from "@plugin/ui";
import type { Workflow } from "@plugin/workflow";
import {
  LIFECYCLE_SPECS,
  type LifecycleSpec,
  type StepSpec,
} from "./specs.js";

export interface BuildWorkflowStateTreeDeps {
  // The viewer reading the chart. When the active row's waitingOn
  // matches `viewer.kind`, the row gets a CTA link replacing the
  // timestamp slot.
  readonly viewer?: { readonly kind: string; readonly id: string } | null;
  // Resolver: party id → display name. Used for the row's actor
  // line. Omit and the role label is used instead.
  readonly nameOf?: (id: string) => string;
}

import { labelForRole } from "./roleLabels.js";

// CTA labels per (workflow-type, current-state, role) — curated
// short verbs. The longer nextAction copy lives in LIFECYCLE_SPECS
// for the under-ribbon callout; this map drives the inline accent
// CTA in the timestamp slot.
const CTA_LABELS: Readonly<
  Record<string, Readonly<Record<string, string>>>
> = {
  ard: {
    proposed: "Send notice →",
    notice_pending: "Convene →",
    in_meeting: "Mark consensus →",
    reconciled: "Open signatures →",
    adjourned_recording: "Sign →",
  },
  consent: {
    requested: "Grant or refuse →",
  },
  amendment: {
    requested: "Respond →",
    under_review: "Decide →",
  },
  evaluation: {
    proposed: "Start REED or skip →",
    reed_in_progress: "Complete REED →",
    consent_pending: "Grant or refuse →",
    testing: "Submit report →",
    report_ready: "Hand off →",
  },
  eligibility: {
    pending: "Convene →",
    in_meeting: "Determine →",
  },
  manifestation: {
    triggered: "Schedule MDR →",
    scheduled: "Convene →",
    in_review: "Determine →",
  },
  transfer_in: {
    proposed: "Adopt or convene →",
  },
};

import { isViewerActor as isViewerActorStrict } from "./teamMembership.js";

function isViewerActor(
  waitingOn: string,
  viewerKind: string | null | undefined,
): boolean {
  if (viewerKind === null || viewerKind === undefined) return false;
  return isViewerActorStrict(waitingOn, viewerKind);
}

function readMetaString(
  w: Workflow,
  key: string | undefined,
): string | undefined {
  if (key === undefined) return undefined;
  const meta = w.metadata as Readonly<Record<string, unknown>>;
  const v = meta[key];
  if (typeof v === "string" && v.length > 0) return v;
  // Fallback to row columns for the well-known timeline keys.
  switch (key) {
    case "scheduledFor":
      return w.scheduledAt;
    case "noticeSentAt":
      return w.noticeSentAt;
    case "finalizedAt":
      return w.finalizedAt;
    case "heldAt":
      return w.heldAt;
    default:
      return undefined;
  }
}

function statusFor(
  step: StepSpec,
  role: "past" | "current" | "future",
): TimelineNodeStatus {
  if (step.kind === "terminal-success") return "terminal";
  if (step.kind === "terminal-alarm") return "denied";
  if (step.kind === "terminal-neutral") return "done";
  if (role === "past") return "done";
  if (role === "current") return "active";
  return "future";
}

function actorFor(step: StepSpec): string | undefined {
  if (step.waitingOn === undefined) return undefined;
  return labelForRole(step.waitingOn);
}

function ctaFor(
  workflowType: string,
  state: string,
): string | undefined {
  return CTA_LABELS[workflowType]?.[state];
}

function rowsFromSpec(
  workflow: Workflow,
  spec: LifecycleSpec,
  deps: BuildWorkflowStateTreeDeps,
): TimelineNode[] {
  const currentState = workflow.state;
  const all = [...spec.sequence, ...spec.branches];
  const currentStep = all.find((s) => s.state === currentState);
  const branchHit = spec.branches.some((b) => b.state === currentState);
  const linearIdx = spec.sequence.findIndex((s) => s.state === currentState);

  const rows: TimelineNode[] = [];

  // Past linear steps — emit each one whose ordinal precedes the
  // current ordinal (or, when in a branch, whose stamp exists).
  for (let i = 0; i < spec.sequence.length; i += 1) {
    const step = spec.sequence[i]!;
    const isPast = branchHit
      ? readMetaString(workflow, step.stampKey) !== undefined
      : linearIdx >= 0 && i < linearIdx;
    const isCurrent = !branchHit && i === linearIdx;
    const isFuture = !isPast && !isCurrent;

    if (branchHit && !isPast) break;

    const status = statusFor(
      step,
      isCurrent ? "current" : isPast ? "past" : "future",
    );
    const timestamp = readMetaString(workflow, step.stampKey) ?? null;

    const row: TimelineNode = {
      id: `${workflow.id}:${step.state}`,
      timestamp,
      status,
      title: step.label,
    };

    // Detail line: nextAction for the active step; otherwise omit.
    if (isCurrent && step.nextAction !== undefined) {
      (row as { -readonly [K in keyof TimelineNode]: TimelineNode[K] }).detail =
        step.nextAction;
    }
    // Actor line: who's responsible (uses role label until nameOf is
    // wired through participants).
    const actor = actorFor(step);
    if (isCurrent && actor !== undefined) {
      (row as { -readonly [K in keyof TimelineNode]: TimelineNode[K] }).actor =
        actor;
    }
    // CTA: present when the viewer matches the responsible role on
    // the active row, AND the (type, state) has a curated CTA label.
    if (
      isCurrent &&
      step.waitingOn !== undefined &&
      isViewerActor(step.waitingOn, deps.viewer?.kind ?? null)
    ) {
      const label = ctaFor(workflow.type, step.state);
      if (label !== undefined) {
        (row as { -readonly [K in keyof TimelineNode]: TimelineNode[K] }).cta =
          {
            label,
            href: `/matters/${workflow.matterId}/workflows/${workflow.id}`,
          };
      }
    }

    rows.push(row);
    if (isFuture && !branchHit) {
      // Still future — keep emitting; the rest of the sequence
      // appears as future rows below the current.
    }
  }

  // Branch hit → emit the terminal branch row in place of (or after)
  // the linear sequence.
  if (branchHit && currentStep !== undefined) {
    const ts = readMetaString(workflow, currentStep.stampKey) ?? null;
    rows.push({
      id: `${workflow.id}:${currentStep.state}`,
      timestamp: ts,
      status: statusFor(currentStep, "current"),
      title: currentStep.label,
    });
  }

  // When the workflow is in a terminal-success state from the linear
  // sequence (e.g. ARD `active` after the full happy path), the loop
  // above already emitted it as a "current" row with terminal status;
  // nothing extra to do here.

  return rows;
}

/**
 * Single-workflow tree. Returns one root TimelineNode whose children
 * are the per-state rows. The root carries the workflow's headline
 * (type label + summary) so the matter-wide orchestrator can render
 * many workflows as siblings under one matter.
 */
export function buildWorkflowStateTree(
  workflow: Workflow,
  deps: BuildWorkflowStateTreeDeps = {},
): readonly TimelineNode[] {
  const spec = LIFECYCLE_SPECS[workflow.type];
  if (spec === undefined) return [];
  return rowsFromSpec(workflow, spec, deps);
}

/**
 * Wrap a workflow's per-state rows under a single parent node so it
 * can be composed alongside other workflows in a single matter-wide
 * tree. The parent's status is derived from the workflow's state:
 * terminal if the workflow is in a final state; active otherwise.
 */
export function buildWorkflowBranch(
  workflow: Workflow,
  deps: BuildWorkflowStateTreeDeps = {},
): TimelineNode | undefined {
  const spec = LIFECYCLE_SPECS[workflow.type];
  if (spec === undefined) return undefined;
  const children = rowsFromSpec(workflow, spec, deps);
  if (children.length === 0) return undefined;
  const meta = workflow.metadata as Readonly<Record<string, unknown>>;
  const summary =
    typeof meta["summary"] === "string" ? meta["summary"] : undefined;
  const isTerminal = spec.branches.some((b) => b.state === workflow.state)
    || spec.sequence.some(
      (s) =>
        s.state === workflow.state &&
        s.kind.startsWith("terminal-"),
    );
  return {
    id: workflow.id,
    timestamp: workflow.createdAt,
    status: isTerminal ? "terminal" : "active",
    title: summary ?? spec.typeLabel,
    detail: spec.subtitle ?? spec.typeLabel,
    children,
  };
}

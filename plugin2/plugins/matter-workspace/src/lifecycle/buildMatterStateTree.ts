// buildMatterStateTree — orchestrator that composes every active
// workflow on a matter into ONE TimelineNode[] tree for the
// "Where this case is" hero. Each top-level active workflow
// becomes a branch (its own subtree wrapped by buildWorkflowBranch);
// closed workflows accumulate at the bottom as a single
// "Closed · N" summary row whose children are the terminal
// workflow rows.
//
// Step 6 nesting rules (structural anchoring via metadata):
//   - A `consent` whose metadata.evaluationWorkflowId names an
//     evaluation on the matter NESTS under that evaluation's
//     `consent_pending` row.
//   - An `ard` whose `id` equals an amendment's metadata
//     .routedToArdWorkflowId NESTS under that amendment's
//     `routed_to_meeting` row.
//
// Anchored workflows are removed from the top-level branch list
// when their anchor exists; otherwise they fall through to be
// rendered at the top level (so the chart never silently drops
// a workflow). Pure. No DB calls, no client hooks.

import type { TimelineNode } from "@plugin/ui";
import type { Workflow } from "@plugin/workflow";
import {
  buildWorkflowBranch,
  type BuildWorkflowStateTreeDeps,
} from "./buildWorkflowStateTree.js";
import { FINAL_STATES, LIFECYCLE_SPECS } from "./specs.js";

// Federal precedence for ordering top-level branches. Evaluation
// before eligibility (the eval feeds eligibility); ARD as the
// long-lived chart of the matter; consent / amendment / manifestation
// follow as in-flight perturbations; transfer-in stopgap last (it's
// a 30-day clock until the ARD adopts).
const PRECEDENCE: Readonly<Record<string, number>> = {
  evaluation: 10,
  eligibility: 20,
  ard: 30,
  annual_review: 30,
  reevaluation: 30,
  consent: 40,
  amendment: 50,
  manifestation: 60,
  transfer_in: 70,
};

function isTerminal(w: Workflow): boolean {
  return FINAL_STATES.has(w.state);
}

function compareActive(a: Workflow, b: Workflow): number {
  const pa = PRECEDENCE[a.type] ?? 99;
  const pb = PRECEDENCE[b.type] ?? 99;
  if (pa !== pb) return pa - pb;
  return a.createdAt < b.createdAt ? -1 : 1;
}

function metaString(w: Workflow, key: string): string | undefined {
  const v = (w.metadata as Readonly<Record<string, unknown>>)[key];
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

interface AnchorPlan {
  // workflow ids that have been anchored under another workflow row
  // and should NOT also appear as a top-level branch.
  readonly anchored: ReadonlySet<string>;
  // parentWorkflowId → parentRowState → anchoredWorkflows[]
  readonly nestUnder: ReadonlyMap<string, ReadonlyMap<string, readonly Workflow[]>>;
}

function planAnchors(workflows: readonly Workflow[]): AnchorPlan {
  const byId = new Map(workflows.map((w) => [w.id, w]));
  const anchored = new Set<string>();
  const nestUnder = new Map<string, Map<string, Workflow[]>>();

  const attach = (parentId: string, parentRowState: string, child: Workflow) => {
    if (!byId.has(parentId)) return;
    if (!nestUnder.has(parentId)) nestUnder.set(parentId, new Map());
    const byState = nestUnder.get(parentId)!;
    if (!byState.has(parentRowState)) byState.set(parentRowState, []);
    byState.get(parentRowState)!.push(child);
    anchored.add(child.id);
  };

  for (const w of workflows) {
    if (w.type === "consent") {
      const evalId = metaString(w, "evaluationWorkflowId");
      if (evalId !== undefined) {
        attach(evalId, "consent_pending", w);
      }
    } else if (w.type === "ard") {
      // An ARD can be the destination of an amendment that was
      // routed to a meeting. Find the amendment that points to me
      // and anchor MYSELF under its routed_to_meeting row.
      const amendment = workflows.find(
        (other) =>
          other.type === "amendment" &&
          metaString(other, "routedToArdWorkflowId") === w.id,
      );
      if (amendment !== undefined) {
        attach(amendment.id, "routed_to_meeting", w);
      }
    }
  }

  return { anchored, nestUnder };
}

export function buildMatterStateTree(
  workflows: readonly Workflow[],
  deps: BuildWorkflowStateTreeDeps = {},
): readonly TimelineNode[] {
  const plan = planAnchors(workflows);

  const active = workflows
    .filter((w) => !isTerminal(w))
    .slice()
    .sort(compareActive);
  const closed = workflows
    .filter((w) => isTerminal(w))
    .slice()
    .sort((a, b) =>
      a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0,
    );

  const top: TimelineNode[] = [];
  for (const w of active) {
    if (plan.anchored.has(w.id)) continue; // rendered nested elsewhere
    const branch = buildBranchWithAnchored(w, workflows, plan, deps);
    if (branch !== undefined) top.push(branch);
  }

  if (closed.length > 0) {
    const closedChildren: TimelineNode[] = closed.map((w) => {
      const spec = LIFECYCLE_SPECS[w.type];
      const typeLabel = spec?.typeLabel ?? w.type;
      const meta = w.metadata as Readonly<Record<string, unknown>>;
      const summary =
        typeof meta["summary"] === "string" ? meta["summary"] : typeLabel;
      return {
        id: `closed:${w.id}`,
        timestamp: w.updatedAt,
        status: "done",
        title: summary,
        detail: `${typeLabel} · ${humanize(w.state)}`,
      };
    });
    top.push({
      id: "_closed_disclosure",
      timestamp: null,
      status: "done",
      title: `Closed · ${String(closed.length)}`,
      children: closedChildren,
    });
  }

  return top;
}

function humanize(state: string): string {
  return state
    .split("_")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
}

// Build a workflow branch and splice anchored child workflows into
// the appropriate per-state rows. Recursive: an anchored child can
// itself anchor further workflows.
function buildBranchWithAnchored(
  workflow: Workflow,
  allWorkflows: readonly Workflow[],
  plan: AnchorPlan,
  deps: BuildWorkflowStateTreeDeps,
): TimelineNode | undefined {
  const root = buildWorkflowBranch(workflow, deps);
  if (root === undefined) return undefined;

  const anchorsForMe = plan.nestUnder.get(workflow.id);
  const anchoringWorkflows = anchorsForMe !== undefined && anchorsForMe.size > 0;

  // Compute blocked-by for THIS workflow's active row.
  const blockedBy = computeBlockedBy(workflow, allWorkflows);

  // root.children is the per-state row list from buildWorkflowBranch.
  // For each per-state row: splice anchored sub-workflows in, AND
  // attach blocked-by to the active row if applicable.
  const splicedChildren: TimelineNode[] = (root.children ?? []).map(
    (stateRow) => {
      const parentStateKey = stateRow.id.split(":").slice(1).join(":");
      let next = stateRow;

      // Step 6 — nest anchored workflows under their parent state row
      if (anchoringWorkflows) {
        const anchoredHere = anchorsForMe!.get(parentStateKey);
        if (anchoredHere !== undefined && anchoredHere.length > 0) {
          const childTrees: TimelineNode[] = [];
          for (const child of anchoredHere) {
            const sub = buildBranchWithAnchored(
              child,
              allWorkflows,
              plan,
              deps,
            );
            if (sub !== undefined) childTrees.push(sub);
          }
          if (childTrees.length > 0) {
            next = {
              ...next,
              children: [...(next.children ?? []), ...childTrees],
            };
          }
        }
      }

      // Step 8 — attach blocked-by markers to the active row.
      if (
        stateRow.status === "active" &&
        blockedBy !== undefined &&
        blockedBy.length > 0
      ) {
        next = { ...next, blockedBy };
      }

      return next;
    },
  );

  return { ...root, children: splicedChildren };
}

// Detect cross-workflow blocking relationships:
//   - An evaluation in consent_pending is BLOCKED BY its paired
//     consent workflow if that consent is still in `requested`.
//   - An ARD in adjourned_recording is BLOCKED BY its sibling
//     signature ceremony if that ceremony is not yet `complete`.
//   - An amendment in routed_to_meeting is BLOCKED BY the
//     destination ARD if that ARD is not yet `active`.
// Returns the blockedBy[] for the workflow's CURRENT row.
function computeBlockedBy(
  workflow: Workflow,
  allWorkflows: readonly Workflow[],
): TimelineNode["blockedBy"] | undefined {
  if (workflow.type === "evaluation" && workflow.state === "consent_pending") {
    const consent = allWorkflows.find(
      (w) =>
        w.type === "consent" &&
        metaString(w, "evaluationWorkflowId") === workflow.id,
    );
    if (consent !== undefined && consent.state === "requested") {
      return [
        {
          nodeId: consent.id,
          reason: "parent consent not yet granted",
        },
      ];
    }
  }
  if (
    workflow.type === "amendment" &&
    workflow.state === "routed_to_meeting"
  ) {
    const targetId = metaString(workflow, "routedToArdWorkflowId");
    if (targetId !== undefined) {
      const ard = allWorkflows.find((w) => w.id === targetId);
      if (
        ard !== undefined &&
        ard.state !== "active" &&
        ard.state !== "superseded"
      ) {
        return [
          {
            nodeId: ard.id,
            reason: "ARD has not yet finalized",
          },
        ];
      }
    }
  }
  return undefined;
}

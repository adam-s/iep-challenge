// workflowsView — the /workflows dashboard's business logic + non-UI state as
// a pure per-request selector (component-logic-separation.md). Resolves the
// viewer's visible matters, batches their workflows, derives each into a
// render-ready hit, and partitions into waiting-on-you / in-flight / recently-
// closed. WorkflowsView renders the result with no API access.

import { accessControlApiRef, identityApiRef } from "@plugin/core";
import { matterApiRef } from "@plugin/matter";
import type { PageRenderContext } from "@plugin/ui";
import { workflowApiRef, type Workflow } from "@plugin/workflow";
import { FINAL_STATES, LIFECYCLE_SPECS } from "./lifecycle/specs.js";
import { isViewerActor } from "./lifecycle/teamMembership.js";

export interface WorkflowsCopy {
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle: string;
}

const PERSONA_COPY: Readonly<Record<string, WorkflowsCopy>> = {
  case_manager: {
    eyebrow: "Caseload",
    title: "Workflows",
    subtitle:
      "Every IEP, evaluation, amendment, and consent across your caseload.",
  },
  special_ed_teacher: {
    eyebrow: "Your classroom",
    title: "Workflows",
    subtitle: "Workflows for the students you teach.",
  },
  gen_ed_teacher: {
    eyebrow: "Your classroom",
    title: "Workflows",
    subtitle: "Workflows for the students you teach.",
  },
  related_service_provider: {
    eyebrow: "Your students",
    title: "Workflows",
    subtitle: "Workflows for the students on your caseload.",
  },
  family: {
    eyebrow: "Your students",
    title: "Workflows",
    subtitle: "Every decision, evaluation, and consent for your child.",
  },
  student: {
    eyebrow: "Your record",
    title: "Workflows",
    subtitle: "Your evaluations, plans, and consents.",
  },
  evaluator: {
    eyebrow: "Evaluations",
    title: "Workflows",
    subtitle: "Every evaluation pipeline you've been routed.",
  },
  administrator: {
    eyebrow: "District",
    title: "Workflows",
    subtitle:
      "Every active IEP, evaluation, and discipline review in the district.",
  },
};

const FALLBACK_COPY: WorkflowsCopy = {
  eyebrow: "Caseload",
  title: "Workflows",
  subtitle: "",
};

function humanize(state: string): string {
  return state
    .split("_")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
}

export interface WorkflowHitVM {
  /** The full workflow — the lifecycle ribbon (a dumb component) reads it. */
  readonly workflow: Workflow;
  readonly matterId: string;
  readonly matterTitle: string;
  readonly typeLabel: string;
  readonly humanState: string;
  readonly nextAction?: string;
  readonly href: string;
}

export interface WorkflowsVM {
  readonly copy: WorkflowsCopy;
  readonly isEmpty: boolean;
  readonly yours: readonly WorkflowHitVM[];
  readonly others: readonly WorkflowHitVM[];
  readonly closedRecent: readonly WorkflowHitVM[];
}

function sortByMatterAndType(
  a: { readonly matterTitle: string; readonly typeLabel: string },
  b: { readonly matterTitle: string; readonly typeLabel: string },
): number {
  if (a.matterTitle !== b.matterTitle) {
    return a.matterTitle < b.matterTitle ? -1 : 1;
  }
  return a.typeLabel < b.typeLabel ? -1 : a.typeLabel > b.typeLabel ? 1 : 0;
}

export async function workflowsView(
  ctx: PageRenderContext,
): Promise<WorkflowsVM> {
  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();
  const viewerKind = persona?.kind ?? "";
  const copy = PERSONA_COPY[viewerKind] ?? PERSONA_COPY["case_manager"] ?? FALLBACK_COPY;

  const matters = await ctx.getApi(matterApiRef);
  const allMatters = matters.listMatters().filter((m) => m.type === "student");

  const accessControl = await ctx.getApi(accessControlApiRef);
  const visibleMatters =
    persona === null || persona === undefined
      ? []
      : await accessControl.filterReadable(
          "matter.read",
          allMatters,
          { personId: persona.id, kind: persona.kind },
          (m) => ({ matterId: m.id }),
        );
  const matterTitleById = new Map(visibleMatters.map((m) => [m.id, m.title]));

  const workflows = await ctx.getApi(workflowApiRef);
  // ONE query for all visible matters' workflows (was an O(matters) N+1).
  const allWorkflows = [
    ...workflows.listWorkflowsForMatters(visibleMatters.map((m) => m.id)).values(),
  ].flat();

  interface Hit extends WorkflowHitVM {
    readonly isViewerActor: boolean;
    readonly closed: boolean;
  }
  const hits: Hit[] = [];
  for (const w of allWorkflows) {
    const spec = LIFECYCLE_SPECS[w.type];
    if (spec === undefined) continue;
    const step = [...spec.sequence, ...spec.branches].find(
      (s) => s.state === w.state,
    );
    hits.push({
      workflow: w,
      matterId: w.matterId,
      matterTitle: matterTitleById.get(w.matterId) ?? w.matterId,
      typeLabel: spec.typeLabel,
      humanState: humanize(w.state),
      ...(step?.nextAction !== undefined ? { nextAction: step.nextAction } : {}),
      href: `/matters/${w.matterId}/workflows/${w.id}`,
      isViewerActor:
        step?.waitingOn !== undefined &&
        viewerKind !== "" &&
        isViewerActor(step.waitingOn, viewerKind),
      closed: FINAL_STATES.has(w.state),
    });
  }

  const active = hits.filter((h) => !h.closed);
  const yours = active
    .filter((h) => h.isViewerActor)
    .sort(sortByMatterAndType);
  const others = active
    .filter((h) => !h.isViewerActor)
    .sort(sortByMatterAndType);
  const closedRecent = hits
    .filter((h) => h.closed)
    .sort((a, b) => (a.workflow.updatedAt < b.workflow.updatedAt ? 1 : -1))
    .slice(0, 8);

  return {
    copy,
    isEmpty: hits.length === 0,
    yours,
    others,
    closedRecent,
  };
}

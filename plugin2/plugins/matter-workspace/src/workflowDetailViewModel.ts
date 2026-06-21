// workflowDetailView — the generic workflow commit surface's business logic +
// non-UI state as a pure per-request selector (component-logic-separation.md).
// Resolves the workflow, runs the matter.read gate, and asks the rights engine
// (viewer.can / allowedActions) which of EVERY state-machine-gated affordance
// this persona may fire — the step action bar plus the six special-case
// composer/decision forms (compose-notice, adopt-transfer-in,
// route-amendment-to-meeting, eligibility, manifestation). Returns a
// render-ready WorkflowDetailVM with the breadcrumb as segments (data, not
// JSX). WorkflowDetailView renders it with no policy calls; the thin page
// renders the breadcrumb and maps `not-found` → notFound().

import type { BreadcrumbSegment } from "@plugin/plugin-breadcrumb";
import { matterApiRef } from "@plugin/matter";
import { directoryApiRef } from "@plugin/plugin-directory";
import type { PageRenderContext } from "@plugin/ui";
import { workflowApiRef, type Workflow } from "@plugin/workflow";
import { allowedActions, resolveViewer } from "@plugin/view";
import { LIFECYCLE_SPECS, FINAL_STATES } from "./lifecycle/specs.js";

export interface WorkflowStepActionVM {
  readonly label: string;
  readonly qualifiedName: string;
}

export type WorkflowDetailVM =
  | { readonly kind: "not-found" }
  | {
      readonly kind: "ready";
      readonly workflow: Workflow;
      readonly partyNames: Readonly<Record<string, string>>;
      readonly typeLabel: string;
      readonly subtitle?: string;
      readonly summary: string;
      readonly isClosed: boolean;
      readonly trail: readonly BreadcrumbSegment[];

      // "Next / Waiting-on" callout.
      readonly showActionCallout: boolean;
      readonly next?: { readonly action: string; readonly waitingOn?: string };

      // State-machine-gated affordances (each already rights-checked).
      readonly allowedStepActions: readonly WorkflowStepActionVM[];
      readonly composeNotice?: {
        readonly label: string;
        readonly variant: "primary" | "secondary";
      };
      readonly adoptTransferIn?: { readonly priorDistrict: string };
      readonly canRouteAmendmentToMeeting: boolean;
      readonly canDetermineEligible: boolean;
      readonly canDetermineNotEligible: boolean;
      readonly canDetermineIsManifestation: boolean;
      readonly canDetermineNotManifestation: boolean;
    };

export async function workflowDetailView(
  ctx: PageRenderContext,
): Promise<WorkflowDetailVM> {
  const matterId = ctx.params["matterId"] ?? "";
  const workflowId = ctx.params["workflowId"] ?? "";
  if (matterId === "" || workflowId === "") return { kind: "not-found" };

  const matters = await ctx.getApi(matterApiRef);
  const matter = matters.getMatter(matterId);
  if (matter === undefined) return { kind: "not-found" };

  const workflows = await ctx.getApi(workflowApiRef);
  const workflow = workflows.getWorkflow(workflowId);
  if (workflow === undefined || workflow.matterId !== matterId) {
    return { kind: "not-found" };
  }

  // Viewer-rights gate via matter.read. resolveViewer collapses the
  // identity → persona → null-guard → access-control dance; every
  // affordance below gates through viewer.can(...).
  const viewer = await resolveViewer(ctx);
  if (viewer === undefined) return { kind: "not-found" };
  if (!(await viewer.canRead("matter.read", { matterId }))) {
    return { kind: "not-found" };
  }

  // Resolve participant slugs → display names so the body never prints
  // raw party ids (e.g. "party-rosa") in the recorded-attendee list.
  const directory = await ctx.getApi(directoryApiRef);
  const partyNames: Record<string, string> = {};
  for (const p of workflow.participants) {
    const name = directory.getById(p.personId)?.displayName;
    if (name !== undefined) partyNames[p.personId] = name;
  }

  const spec = LIFECYCLE_SPECS[workflow.type];
  const typeLabel = spec?.typeLabel ?? workflow.type;
  const subtitle = spec?.subtitle;
  const isClosed = FINAL_STATES.has(workflow.state);
  const meta = workflow.metadata as Readonly<Record<string, unknown>>;
  const summary =
    typeof meta["summary"] === "string" ? meta["summary"] : typeLabel;

  const allSteps =
    spec === undefined ? [] : [...spec.sequence, ...spec.branches];
  const currentStep = allSteps.find((s) => s.state === workflow.state);

  // Ask the rights engine which declared actions this viewer can fire.
  // The qualifiedName IS the policy id, and every swept write policy
  // takes { workflowId, matterId } as target.
  const allowedStepActions: readonly WorkflowStepActionVM[] =
    currentStep?.actions === undefined
      ? []
      : await allowedActions(viewer, currentStep.actions, {
          workflowId: workflow.id,
          matterId: workflow.matterId,
        });

  // Compose-meeting-notice — special-case for an ARD/annual_review/transfer_in
  // freshly in `proposed`. Creates a SIBLING document and redirects to its
  // composer (different shape from the advance-the-workflow bar).
  const canComposeNotice =
    (workflow.type === "ard" ||
      workflow.type === "annual_review" ||
      workflow.type === "transfer_in") &&
    workflow.state === "proposed"
      ? await viewer.can("meeting-notice.create", {
          workflowId: workflow.id,
          matterId: workflow.matterId,
        })
      : false;

  // Transfer-in.proposed: §300.323(e) lets the receiving LEA adopt the prior
  // IEP without convening. priorDistrict is read from matter.identifiers.
  const transferInPriorDistrict = (() => {
    if (workflow.type !== "transfer_in" || workflow.state !== "proposed") {
      return undefined;
    }
    const ids = matter.identifiers as Readonly<Record<string, unknown>>;
    const ti = ids["transferIn"] as
      | Readonly<Record<string, unknown>>
      | undefined;
    return ti !== undefined && typeof ti["priorDistrict"] === "string"
      ? (ti["priorDistrict"] as string)
      : undefined;
  })();
  const canAdoptTransferIn =
    transferInPriorDistrict !== undefined
      ? await viewer.can("iep-meeting.adoptAsTransferred", {
          workflowId: workflow.id,
          priorDistrict: transferInPriorDistrict,
          matterId: workflow.matterId,
        })
      : false;

  // Amendment.under_review: §300.324(a)(4) route-to-meeting.
  const canRouteAmendmentToMeeting =
    workflow.type === "amendment" && workflow.state === "under_review"
      ? await viewer.can("amendment.routeToMeeting", {
          workflowId: workflow.id,
          routedToArdWorkflowId: "x",
          matterId: workflow.matterId,
        })
      : false;

  // Eligibility.in_meeting: §300.306 determine-eligible / not-eligible.
  const canDetermineEligible =
    workflow.type === "eligibility" && workflow.state === "in_meeting"
      ? await viewer.can("eligibility.determineEligible", {
          workflowId: workflow.id,
          category: "autism",
          basis: "x",
          matterId: workflow.matterId,
        })
      : false;
  const canDetermineNotEligible =
    workflow.type === "eligibility" && workflow.state === "in_meeting"
      ? await viewer.can("eligibility.determineNotEligible", {
          workflowId: workflow.id,
          basis: "x",
          matterId: workflow.matterId,
        })
      : false;

  // Manifestation.in_review: §300.530(e)(1) prong determination.
  const canDetermineIsManifestation =
    workflow.type === "manifestation" && workflow.state === "in_review"
      ? await viewer.can("manifestation.determineIsManifestation", {
          workflowId: workflow.id,
          matterId: workflow.matterId,
        })
      : false;
  const canDetermineNotManifestation =
    workflow.type === "manifestation" && workflow.state === "in_review"
      ? await viewer.can("manifestation.determineNotManifestation", {
          workflowId: workflow.id,
          matterId: workflow.matterId,
        })
      : false;

  const trail: BreadcrumbSegment[] = [
    { label: "Matters", href: "/" },
    { label: matter.title, href: `/matters/${matter.id}` },
    { label: typeLabel },
  ];

  const showActionCallout =
    currentStep !== undefined &&
    (currentStep.nextAction !== undefined ||
      (currentStep.actions !== undefined && currentStep.actions.length > 0));

  const next =
    currentStep?.nextAction !== undefined
      ? {
          action: currentStep.nextAction,
          ...(currentStep.waitingOn !== undefined
            ? { waitingOn: currentStep.waitingOn }
            : {}),
        }
      : undefined;

  return {
    kind: "ready",
    workflow,
    partyNames,
    typeLabel,
    ...(subtitle !== undefined ? { subtitle } : {}),
    summary,
    isClosed,
    trail,
    showActionCallout,
    ...(next !== undefined ? { next } : {}),
    allowedStepActions,
    ...(canComposeNotice
      ? {
          composeNotice: {
            label:
              workflow.type === "transfer_in"
                ? "Convene a team meeting"
                : "Compose meeting notice",
            variant: canAdoptTransferIn
              ? ("secondary" as const)
              : ("primary" as const),
          },
        }
      : {}),
    ...(canAdoptTransferIn && transferInPriorDistrict !== undefined
      ? { adoptTransferIn: { priorDistrict: transferInPriorDistrict } }
      : {}),
    canRouteAmendmentToMeeting,
    canDetermineEligible,
    canDetermineNotEligible,
    canDetermineIsManifestation,
    canDetermineNotManifestation,
  };
}

/**
 * iep-meeting's contribution to the CASELOAD surface — the IEP HEAD status cell.
 *
 * The IEP document has no machine of its own; its lifecycle IS the paired ARD's
 * (iep-common). So the caseload's "IEP status" is a projection of the matter's
 * current ARD workflow state. This module registers a `CaseloadContributor` into
 * the caseload aggregator's ExtensionPoint, injecting ONLY the workflow service —
 * the aggregator never imports iep-meeting. Boot order runs this module's init
 * before the caseload plugin's, so the contributor is present at request time.
 *
 * `projectIepHead` is exported as pure logic so the state→label/tone mapping is
 * unit-tested without a backend.
 */
import { coreServices, createBackendModule, type DeadlinesService } from "@keystone/backend-plugin-api";
import { workflowServiceRef, type WorkflowService } from "@keystone/plugin-workflow-backend";
import type { Workflow } from "@keystone/plugin-workflow-common";
import { caseloadContributorExtensionPoint } from "@keystone/plugin-caseload-backend";
import {
  CASELOAD_PLUGIN_ID,
  deadlineFromDue,
  reviewDueCell,
  type CaseloadCell,
  type CaseloadContributor,
} from "@keystone/plugin-caseload-common";
import { ANNUAL_REVIEW_CLOCK, ARD_WORKFLOW_TYPE, isOperativeArdState } from "@keystone/plugin-iep-meeting-common";

/** Project an ARD state (or none) into the IEP HEAD status cell — the iep-common phases. */
export function projectIepHead(ardState: string | undefined): CaseloadCell {
  switch (ardState) {
    case "active":
    case "forced_implementation":
      return { kind: "iepStatus", label: "In force", tone: "success" };
    // §300.300 partial consent — the accepted portions are being implemented.
    case "active_with_exceptions":
      return { kind: "iepStatus", label: "In force — with exceptions", tone: "success" };
    // The family declined; a new cycle (or due process) is the next move.
    case "rejected":
      return { kind: "iepStatus", label: "Declined", tone: "danger" };
    case "adjourned_recording":
      return { kind: "iepStatus", label: "Awaiting signatures", tone: "warning" };
    case "proposed":
    case "notice_pending":
    case "in_meeting":
    case "reconciled":
    case "recess_pending":
      return { kind: "iepStatus", label: "Draft", tone: "info" };
    default:
      // no ARD, or a superseded-only history → no IEP currently in process
      return { kind: "iepStatus", label: "No active IEP", tone: "neutral" };
  }
}

/**
 * The matter's CURRENT ARD — the same precedence readiness uses (an open signing
 * window, else the OPERATIVE cycle, else the newest non-superseded): under
 * stay-put a declined amendment leaves a newer `rejected` ARD beside the
 * still-in-force one, and recency alone would read "Declined" while the IEP is
 * legally in effect.
 */
function pickHeadArd(ards: readonly Workflow[]): Workflow | undefined {
  const newest = (xs: readonly Workflow[]): Workflow | undefined =>
    [...xs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const live = ards.filter((a) => a.state !== "superseded");
  return (
    newest(live.filter((a) => a.state === "adjourned_recording")) ??
    newest(live.filter((a) => isOperativeArdState(a.state))) ??
    newest(live)
  );
}

/** The contributor itself — pure over the workflow service. One batch read, no per-row fan-out. */
export function createIepStatusContributor(workflows: WorkflowService): CaseloadContributor {
  return {
    key: "iepStatus",
    enrich: ({ matterIds }) => {
      const byMatter = workflows.listWorkflowsForMatters(matterIds);
      const out = new Map<string, CaseloadCell>();
      for (const matterId of matterIds) {
        const ards = (byMatter.get(matterId) ?? []).filter((w) => w.type === ARD_WORKFLOW_TYPE);
        out.set(matterId, projectIepHead(pickHeadArd(ards)?.state));
      }
      return out;
    },
  };
}

/**
 * The compliance contributor — each in-force IEP's annual-review status
 * (§300.324(b), reviewed not less than annually). Reads the DEADLINES TABLE:
 * the clock advanceArd armed when the ARD went active is the single source of
 * the due date (no read-time recomputation from signatures — P2's
 * clocks-as-data). A FIRED clock is still shown (lapsed = Overdue) until a new
 * cycle satisfies it. One batch read of workflows + one of deadlines, no
 * per-row fan-out. `now` is injected so the projection is testable. A matter
 * with no annual-review clock gets no cell — the column is simply blank.
 */
export function createReviewDueContributor(
  workflows: WorkflowService,
  deadlines: DeadlinesService,
  now: () => string,
): CaseloadContributor {
  return {
    key: "reviewDue",
    enrich: ({ matterIds }) => {
      const byMatter = workflows.listWorkflowsForMatters(matterIds);
      const ardIdsByMatter = new Map<string, readonly string[]>();
      const allArdIds: string[] = [];
      for (const matterId of matterIds) {
        const ids = (byMatter.get(matterId) ?? []).filter((w) => w.type === ARD_WORKFLOW_TYPE).map((w) => w.id);
        ardIdsByMatter.set(matterId, ids);
        allArdIds.push(...ids);
      }
      const clocks = deadlines
        .listForTargets(allArdIds)
        .filter((d) => d.clockId === ANNUAL_REVIEW_CLOCK && d.satisfiedAt === null);
      const byTarget = new Map(clocks.map((d) => [d.targetId, d]));
      const nowISO = now();
      const out = new Map<string, CaseloadCell>();
      for (const [matterId, ardIds] of ardIdsByMatter) {
        // The matter's current cycle: the unsatisfied clock with the LATEST due.
        const current = ardIds
          .map((id) => byTarget.get(id))
          .filter((d): d is NonNullable<typeof d> => d !== undefined)
          .sort((a, b) => b.dueAt.localeCompare(a.dueAt))[0];
        if (current === undefined) continue;
        out.set(matterId, reviewDueCell(deadlineFromDue(current.dueAt, nowISO)));
      }
      return out;
    },
  };
}

export const iepMeetingCaseloadModule = createBackendModule({
  pluginId: CASELOAD_PLUGIN_ID,
  moduleId: "iep-status",
  register(reg) {
    reg.registerInit({
      deps: { contributors: caseloadContributorExtensionPoint, workflows: workflowServiceRef, deadlines: coreServices.deadlines },
      init({ contributors, workflows, deadlines }) {
        contributors.addContributor(createIepStatusContributor(workflows));
        contributors.addContributor(createReviewDueContributor(workflows, deadlines, () => new Date().toISOString()));
      },
    });
  },
});

export default iepMeetingCaseloadModule;

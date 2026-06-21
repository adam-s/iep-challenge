/**
 * evaluation's contribution to the CASELOAD surface — the "Evaluation" status cell.
 * Shows the matter's most-recent evaluation state as a toned chip (Proposed · REED ·
 * Awaiting consent · Testing · Report ready · …). Registers a `CaseloadContributor`
 * into the caseload aggregator's ExtensionPoint, injecting ONLY the workflow service
 * — the aggregator never imports evaluation. No evaluation → no cell (blank column).
 * `projectEvaluationStatus` is pure so the state→chip mapping is unit-tested.
 */
import { createBackendModule } from "@keystone/backend-plugin-api";
import { workflowServiceRef, type WorkflowService } from "@keystone/plugin-workflow-backend";
import type { Workflow } from "@keystone/plugin-workflow-common";
import { caseloadContributorExtensionPoint } from "@keystone/plugin-caseload-backend";
import { CASELOAD_PLUGIN_ID, type CaseloadCell, type CaseloadContributor } from "@keystone/plugin-caseload-common";
import { EVALUATION_WORKFLOW_TYPE } from "@keystone/plugin-evaluation-common";

/** Project an evaluation state into the caseload cell — undefined when there's none (blank column). */
export function projectEvaluationStatus(state: string | undefined): CaseloadCell | undefined {
  switch (state) {
    case "proposed":
      return { kind: "evaluationStatus", label: "Proposed", tone: "info" };
    case "reed_in_progress":
      return { kind: "evaluationStatus", label: "REED", tone: "info" };
    case "consent_pending":
      return { kind: "evaluationStatus", label: "Awaiting consent", tone: "warning" };
    case "testing":
      return { kind: "evaluationStatus", label: "Testing", tone: "info" };
    case "report_ready":
      return { kind: "evaluationStatus", label: "Report ready", tone: "success" };
    case "eligibility_handoff":
      return { kind: "evaluationStatus", label: "Handed off", tone: "neutral" };
    case "no_additional_data_needed":
      return { kind: "evaluationStatus", label: "No more data", tone: "neutral" };
    case "consent_refused":
      return { kind: "evaluationStatus", label: "Refused", tone: "danger" };
    case "withdrawn":
      return { kind: "evaluationStatus", label: "Withdrawn", tone: "neutral" };
    default:
      return undefined;
  }
}

/** The matter's CURRENT evaluation: the most recently updated one (undefined if none). */
function pickLatest(evals: readonly Workflow[]): Workflow | undefined {
  if (evals.length === 0) return undefined;
  return [...evals].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
}

export function createEvaluationStatusContributor(workflows: WorkflowService): CaseloadContributor {
  return {
    key: "evaluationStatus",
    enrich: ({ matterIds }) => {
      const byMatter = workflows.listWorkflowsForMatters(matterIds);
      const out = new Map<string, CaseloadCell>();
      for (const matterId of matterIds) {
        const evals = (byMatter.get(matterId) ?? []).filter((w) => w.type === EVALUATION_WORKFLOW_TYPE);
        const cell = projectEvaluationStatus(pickLatest(evals)?.state);
        if (cell !== undefined) out.set(matterId, cell);
      }
      return out;
    },
  };
}

export const evaluationCaseloadModule = createBackendModule({
  pluginId: CASELOAD_PLUGIN_ID,
  moduleId: "evaluation-status",
  register(reg) {
    reg.registerInit({
      deps: { contributors: caseloadContributorExtensionPoint, workflows: workflowServiceRef },
      init({ contributors, workflows }) {
        contributors.addContributor(createEvaluationStatusContributor(workflows));
      },
    });
  },
});

export default evaluationCaseloadModule;

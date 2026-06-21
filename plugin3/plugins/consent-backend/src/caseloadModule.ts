/**
 * consent's contribution to the CASELOAD surface — the "Consent" status cell.
 *
 * A matter may carry several consent workflows over time (initial eval, reeval,
 * records…). The caseload column shows the MOST RECENT one's state, projected to a
 * toned chip (Pending / Granted / Refused / Revoked). This module registers a
 * `CaseloadContributor` into the caseload aggregator's ExtensionPoint, injecting
 * ONLY the workflow service — the aggregator never imports consent. A matter with
 * no consent gets no cell (the column is simply blank), mirroring reviewDue.
 *
 * `projectConsentStatus` is exported as pure logic so the state→label/tone mapping
 * is unit-tested without a backend.
 */
import { createBackendModule } from "@keystone/backend-plugin-api";
import { workflowServiceRef, type WorkflowService } from "@keystone/plugin-workflow-backend";
import type { Workflow } from "@keystone/plugin-workflow-common";
import { caseloadContributorExtensionPoint } from "@keystone/plugin-caseload-backend";
import { CASELOAD_PLUGIN_ID, type CaseloadCell, type CaseloadContributor } from "@keystone/plugin-caseload-common";
import { CONSENT_WORKFLOW_TYPE } from "@keystone/plugin-consent-common";

/** Project a consent state into the caseload cell — undefined when there's no consent (blank column). */
export function projectConsentStatus(state: string | undefined): CaseloadCell | undefined {
  switch (state) {
    case "granted":
      return { kind: "consentStatus", label: "Granted", tone: "success" };
    case "requested":
      return { kind: "consentStatus", label: "Pending", tone: "info" };
    case "refused":
      return { kind: "consentStatus", label: "Refused", tone: "danger" };
    case "revoked":
      return { kind: "consentStatus", label: "Revoked", tone: "warning" };
    default:
      return undefined;
  }
}

/** The matter's CURRENT consent: the most recently updated one (undefined if none). */
function pickLatest(consents: readonly Workflow[]): Workflow | undefined {
  if (consents.length === 0) return undefined;
  return [...consents].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
}

/** The contributor — pure over the workflow service. One batch read, no per-row fan-out. */
export function createConsentStatusContributor(workflows: WorkflowService): CaseloadContributor {
  return {
    key: "consentStatus",
    enrich: ({ matterIds }) => {
      const byMatter = workflows.listWorkflowsForMatters(matterIds);
      const out = new Map<string, CaseloadCell>();
      for (const matterId of matterIds) {
        const consents = (byMatter.get(matterId) ?? []).filter((w) => w.type === CONSENT_WORKFLOW_TYPE);
        const cell = projectConsentStatus(pickLatest(consents)?.state);
        if (cell !== undefined) out.set(matterId, cell);
      }
      return out;
    },
  };
}

export const consentCaseloadModule = createBackendModule({
  pluginId: CASELOAD_PLUGIN_ID,
  moduleId: "consent-status",
  register(reg) {
    reg.registerInit({
      deps: { contributors: caseloadContributorExtensionPoint, workflows: workflowServiceRef },
      init({ contributors, workflows }) {
        contributors.addContributor(createConsentStatusContributor(workflows));
      },
    });
  },
});

export default consentCaseloadModule;

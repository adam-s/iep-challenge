/**
 * The caseload's contributor ExtensionPoint — the cross-plugin enrichment seam.
 * The aggregator plugin owns + registers the impl (collecting into an array);
 * any domain plugin contributes via a `createBackendModule({ pluginId: "caseload" })`
 * that receives this ref in its init deps and calls `addContributor`. The backend
 * analogue of the frontend "owner declares a slot" pattern (cf. hello.greetings).
 *
 * Boot order guarantees modules init BEFORE the caseload plugin, so every
 * contributor is present by the time a `list` request is served.
 */
import { createExtensionPoint } from "@keystone/backend-plugin-api";
import type { CaseloadContributorRegistry } from "@keystone/plugin-caseload-common";

export const caseloadContributorExtensionPoint = createExtensionPoint<CaseloadContributorRegistry>({
  id: "caseload.contributors",
});

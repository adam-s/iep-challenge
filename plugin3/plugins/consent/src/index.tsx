/**
 * The consent frontend plugin. Two seams:
 *   - an ApiBlueprint extension provides the tRPC client (deps: identityApiRef);
 *   - it contributes ConsentTimelineAction into the caseload State-timeline tab via
 *     caseload's exported StudentTimelineActionBlueprint — caseload never imports
 *     consent (the "owner declares a slot, contributor fills it" pattern). No page,
 *     no nav item: consent rides the student surface, keyed by the route's matterId.
 */
import { apiExtension, createApiFactory, createFrontendPlugin, identityApiRef } from "@keystone/frontend-plugin-api";
import { StudentTimelineActionBlueprint } from "@keystone/plugin-caseload";
import { CONSENT_PLUGIN_ID } from "@keystone/plugin-consent-common";
import { consentApiRef, createConsentClient } from "./api.js";
import { ConsentTimelineAction } from "./ConsentTimelineAction.js";

export { consentApiRef } from "./api.js";
export type { ConsentClient } from "./api.js";

export const consentPlugin = createFrontendPlugin({
  pluginId: CONSENT_PLUGIN_ID,
  extensions: [
    apiExtension(
      "api",
      createApiFactory({
        api: consentApiRef,
        deps: { identity: identityApiRef },
        factory: ({ identity }) => createConsentClient(identity),
      }),
    ),
    StudentTimelineActionBlueprint.make({ name: "consent", params: { element: <ConsentTimelineAction /> } }),
  ],
});

export default consentPlugin;

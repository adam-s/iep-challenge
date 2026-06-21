/**
 * The evaluation frontend plugin. Provides the tRPC client (ApiBlueprint) and
 * contributes EvaluationTimelineAction into the caseload State-timeline tab via
 * caseload's exported StudentTimelineActionBlueprint — the same seam consent uses,
 * so caseload never imports evaluation. No page/nav: it rides the student surface,
 * keyed by the route's matterId.
 */
import { apiExtension, createApiFactory, createFrontendPlugin, identityApiRef } from "@keystone/frontend-plugin-api";
import { StudentTimelineActionBlueprint } from "@keystone/plugin-caseload";
import { EVALUATION_PLUGIN_ID } from "@keystone/plugin-evaluation-common";
import { createEvaluationClient, evaluationApiRef } from "./api.js";
import { EvaluationTimelineAction } from "./EvaluationTimelineAction.js";

export { evaluationApiRef } from "./api.js";
export type { EvaluationClient } from "./api.js";

export const evaluationPlugin = createFrontendPlugin({
  pluginId: EVALUATION_PLUGIN_ID,
  extensions: [
    apiExtension(
      "api",
      createApiFactory({
        api: evaluationApiRef,
        deps: { identity: identityApiRef },
        factory: ({ identity }) => createEvaluationClient(identity),
      }),
    ),
    StudentTimelineActionBlueprint.make({ name: "evaluation", params: { element: <EvaluationTimelineAction /> } }),
  ],
});

export default evaluationPlugin;

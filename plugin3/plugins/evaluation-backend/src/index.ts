/**
 * @keystone/plugin-evaluation-backend — the §300.301–306 evaluation/REED FLOW
 * backend plugin. Mounts at /api/evaluation/trpc; publishes on EVALUATION_TOPIC.
 * On handoff it spawns an eligibility workflow row (the evaluation→eligibility
 * edge) via the shared workflow service.
 */
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { coreServices, createBackendPlugin } from "@keystone/backend-plugin-api";
import type { DatabaseService } from "@keystone/backend-plugin-api";
import { FlowStore } from "@keystone/state-machine";
import { workflowServiceRef } from "@keystone/plugin-workflow-backend";
import { directoryServiceRef } from "@keystone/plugin-directory-backend";
import { EVALUATION_PLUGIN_ID, EVALUATION_TOPIC } from "@keystone/plugin-evaluation-common";
import { WORKFLOW_TOPIC } from "@keystone/plugin-workflow-common";
import { createEvaluationRouter } from "./router.js";

export type { EvaluationRouter } from "./router.js";
export { evaluationFlowMachine } from "./evaluationFlow.js";
export { evaluationCaseloadModule, createEvaluationStatusContributor, projectEvaluationStatus } from "./caseloadModule.js";
export { evaluationTimelineModule } from "./timelineModule.js";

export const evaluationBackendPlugin = createBackendPlugin({
  pluginId: EVALUATION_PLUGIN_ID,
  register(reg) {
    reg.registerInit({
      deps: {
        http: coreServices.httpRouter,
        database: coreServices.database,
        accessControl: coreServices.accessControl,
        auditor: coreServices.auditor,
        deadlines: coreServices.deadlines,
        auth: coreServices.auth,
        events: coreServices.events,
        logger: coreServices.logger,
        workflows: workflowServiceRef,
        directory: directoryServiceRef,
      },
      async init({ http, database, accessControl, auditor, deadlines, auth, events, logger, workflows, directory }) {
        const db = await (database as DatabaseService).getClient();
        const r = createEvaluationRouter({
          db,
          flowStore: new FlowStore(db),
          workflows,
          directory,
          accessControl,
          auditor,
          deadlines,
          onChanged: () => {
            events.publish(EVALUATION_TOPIC);
            events.publish(WORKFLOW_TOPIC); // matter-wide views (timeline tree, journey)
          },
        });
        const trpcApp = new Hono();
        trpcApp.use(
          "/trpc/*",
          trpcServer({
            endpoint: `/api/${EVALUATION_PLUGIN_ID}/trpc`,
            router: r,
            createContext: (_opts, c) => ({ principal: auth.principalFromHeaders(c.req.raw.headers) }),
          }),
        );
        http.use(trpcApp);
        logger.info("evaluation backend ready");
      },
    });
  },
});

export default evaluationBackendPlugin;

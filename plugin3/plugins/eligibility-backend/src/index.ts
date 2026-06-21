/**
 * @keystone/plugin-eligibility-backend — the eligibility FLOW backend plugin.
 * Injects workflow + directory + core services, builds the router over a
 * FlowStore, mounts at /api/eligibility/trpc, publishes on ELIGIBILITY_TOPIC.
 */
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { coreServices, createBackendPlugin } from "@keystone/backend-plugin-api";
import type { DatabaseService } from "@keystone/backend-plugin-api";
import { FlowStore } from "@keystone/state-machine";
import { workflowServiceRef } from "@keystone/plugin-workflow-backend";
import { directoryServiceRef } from "@keystone/plugin-directory-backend";
import { ELIGIBILITY_PLUGIN_ID, ELIGIBILITY_TOPIC } from "@keystone/plugin-eligibility-common";
import { createEligibilityRouter } from "./router.js";

export type { EligibilityRouter } from "./router.js";
export { eligibilityFlowMachine } from "./eligibilityFlow.js";
export { eligibilityTimelineModule } from "./timelineModule.js";

export const eligibilityBackendPlugin = createBackendPlugin({
  pluginId: ELIGIBILITY_PLUGIN_ID,
  register(reg) {
    reg.registerInit({
      deps: {
        http: coreServices.httpRouter,
        database: coreServices.database,
        accessControl: coreServices.accessControl,
        auditor: coreServices.auditor,
        auth: coreServices.auth,
        events: coreServices.events,
        logger: coreServices.logger,
        workflows: workflowServiceRef,
        directory: directoryServiceRef,
      },
      async init({ http, database, accessControl, auditor, auth, events, logger, workflows, directory }) {
        const db = await (database as DatabaseService).getClient();
        const r = createEligibilityRouter({
          db,
          flowStore: new FlowStore(db),
          workflows,
          directory,
          accessControl,
          auditor,
          onChanged: () => events.publish(ELIGIBILITY_TOPIC),
        });
        const trpcApp = new Hono();
        trpcApp.use(
          "/trpc/*",
          trpcServer({
            endpoint: `/api/${ELIGIBILITY_PLUGIN_ID}/trpc`,
            router: r,
            createContext: (_opts, c) => ({ principal: auth.principalFromHeaders(c.req.raw.headers) }),
          }),
        );
        http.use(trpcApp);
        logger.info("eligibility backend ready");
      },
    });
  },
});

export default eligibilityBackendPlugin;

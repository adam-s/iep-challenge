/**
 * @keystone/plugin-amendment-backend — the §300.324 amendment FLOW backend plugin.
 * Mounts the router at /api/amendment/trpc; publishes on AMENDMENT_TOPIC.
 */
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { coreServices, createBackendPlugin } from "@keystone/backend-plugin-api";
import type { DatabaseService } from "@keystone/backend-plugin-api";
import { FlowStore } from "@keystone/state-machine";
import { workflowServiceRef } from "@keystone/plugin-workflow-backend";
import { directoryServiceRef } from "@keystone/plugin-directory-backend";
import { AMENDMENT_PLUGIN_ID, AMENDMENT_TOPIC } from "@keystone/plugin-amendment-common";
import { createAmendmentRouter } from "./router.js";

export type { AmendmentRouter } from "./router.js";
export { amendmentFlowMachine } from "./amendmentFlow.js";
export { amendmentTimelineModule } from "./timelineModule.js";

export const amendmentBackendPlugin = createBackendPlugin({
  pluginId: AMENDMENT_PLUGIN_ID,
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
        const r = createAmendmentRouter({
          db,
          flowStore: new FlowStore(db),
          workflows,
          directory,
          accessControl,
          auditor,
          onChanged: () => events.publish(AMENDMENT_TOPIC),
        });
        const trpcApp = new Hono();
        trpcApp.use(
          "/trpc/*",
          trpcServer({
            endpoint: `/api/${AMENDMENT_PLUGIN_ID}/trpc`,
            router: r,
            createContext: (_opts, c) => ({ principal: auth.principalFromHeaders(c.req.raw.headers) }),
          }),
        );
        http.use(trpcApp);
        logger.info("amendment backend ready");
      },
    });
  },
});

export default amendmentBackendPlugin;

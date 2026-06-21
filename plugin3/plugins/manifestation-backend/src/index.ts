/**
 * @keystone/plugin-manifestation-backend — the §300.530(e) MDR FLOW backend
 * plugin. Mounts at /api/manifestation/trpc; publishes on MANIFESTATION_TOPIC.
 */
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { coreServices, createBackendPlugin } from "@keystone/backend-plugin-api";
import type { DatabaseService } from "@keystone/backend-plugin-api";
import { FlowStore } from "@keystone/state-machine";
import { workflowServiceRef } from "@keystone/plugin-workflow-backend";
import { directoryServiceRef } from "@keystone/plugin-directory-backend";
import { MANIFESTATION_PLUGIN_ID, MANIFESTATION_TOPIC } from "@keystone/plugin-manifestation-common";
import { createManifestationRouter } from "./router.js";

export type { ManifestationRouter } from "./router.js";
export { manifestationFlowMachine } from "./manifestationFlow.js";
export { manifestationTimelineModule } from "./timelineModule.js";

export const manifestationBackendPlugin = createBackendPlugin({
  pluginId: MANIFESTATION_PLUGIN_ID,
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
        const r = createManifestationRouter({
          db,
          flowStore: new FlowStore(db),
          workflows,
          directory,
          accessControl,
          auditor,
          onChanged: () => events.publish(MANIFESTATION_TOPIC),
        });
        const trpcApp = new Hono();
        trpcApp.use(
          "/trpc/*",
          trpcServer({
            endpoint: `/api/${MANIFESTATION_PLUGIN_ID}/trpc`,
            router: r,
            createContext: (_opts, c) => ({ principal: auth.principalFromHeaders(c.req.raw.headers) }),
          }),
        );
        http.use(trpcApp);
        logger.info("manifestation backend ready");
      },
    });
  },
});

export default manifestationBackendPlugin;

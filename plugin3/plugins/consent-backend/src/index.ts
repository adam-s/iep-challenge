/**
 * @keystone/plugin-consent-backend — the consent FLOW backend plugin. Injects the
 * workflow + directory services + core services, builds the consent tRPC router
 * over a FlowStore, and mounts it at /api/consent/trpc. A lifecycle change
 * publishes a realtime signal on CONSENT_TOPIC.
 */
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { coreServices, createBackendPlugin } from "@keystone/backend-plugin-api";
import type { DatabaseService } from "@keystone/backend-plugin-api";
import { FlowStore } from "@keystone/state-machine";
import { workflowServiceRef } from "@keystone/plugin-workflow-backend";
import { directoryServiceRef } from "@keystone/plugin-directory-backend";
import { CONSENT_PLUGIN_ID, CONSENT_TOPIC } from "@keystone/plugin-consent-common";
import { WORKFLOW_TOPIC } from "@keystone/plugin-workflow-common";
import { createConsentRouter } from "./router.js";

export type { ConsentRouter } from "./router.js";
export { consentFlowMachine } from "./consentFlow.js";
export { consentCaseloadModule, createConsentStatusContributor, projectConsentStatus } from "./caseloadModule.js";
export { consentTimelineModule } from "./timelineModule.js";

export const consentBackendPlugin = createBackendPlugin({
  pluginId: CONSENT_PLUGIN_ID,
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
        const consentRouter = createConsentRouter({
          db,
          flowStore: new FlowStore(db),
          workflows,
          directory,
          accessControl,
          auditor,
          deadlines,
          onChanged: () => {
            events.publish(CONSENT_TOPIC);
            events.publish(WORKFLOW_TOPIC); // matter-wide views (timeline tree, journey)
          },
        });
        const trpcApp = new Hono();
        trpcApp.use(
          "/trpc/*",
          trpcServer({
            endpoint: `/api/${CONSENT_PLUGIN_ID}/trpc`,
            router: consentRouter,
            createContext: (_opts, c) => ({ principal: auth.principalFromHeaders(c.req.raw.headers) }),
          }),
        );
        http.use(trpcApp);
        logger.info("consent backend ready");
      },
    });
  },
});

export default consentBackendPlugin;

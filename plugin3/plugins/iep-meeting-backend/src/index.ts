/**
 * @keystone/plugin-iep-meeting-backend — the ARD lifecycle (§300.322) FLOW
 * backend plugin. Mounts the router at /api/iep-meeting/trpc; publishes on
 * ARD_TOPIC. Exports `completeArdSignatures` + `ardFlowMachine` for the iep
 * plugin to advance the ARD on its last signature (acyclic: iep → iep-meeting).
 */
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { coreServices, createBackendPlugin } from "@keystone/backend-plugin-api";
import type { DatabaseService } from "@keystone/backend-plugin-api";
import { FlowStore } from "@keystone/state-machine";
import { workflowServiceRef } from "@keystone/plugin-workflow-backend";
import { documentServiceRef } from "@keystone/plugin-document-backend";
import { directoryServiceRef } from "@keystone/plugin-directory-backend";
import { ARD_TOPIC, IEP_MEETING_PLUGIN_ID } from "@keystone/plugin-iep-meeting-common";
import { createArdRouter } from "./router.js";

export type { ArdRouter, SignaturesOutcome } from "./router.js";
export { advanceArd, completeArdSignatures } from "./router.js";
export { ardFlowMachine } from "./ardFlow.js";
export { iepMeetingCaseloadModule, createIepStatusContributor, projectIepHead } from "./caseloadModule.js";
export { iepMeetingTimelineModule } from "./timelineModule.js";

export const iepMeetingBackendPlugin = createBackendPlugin({
  pluginId: IEP_MEETING_PLUGIN_ID,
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
        documents: documentServiceRef,
        directory: directoryServiceRef,
      },
      async init({ http, database, accessControl, auditor, deadlines, auth, events, logger, workflows, documents, directory }) {
        const db = await (database as DatabaseService).getClient();
        const r = createArdRouter({
          db,
          flowStore: new FlowStore(db),
          workflows,
          documents,
          directory,
          accessControl,
          auditor,
          deadlines,
          onChanged: () => events.publish(ARD_TOPIC),
        });
        const trpcApp = new Hono();
        trpcApp.use(
          "/trpc/*",
          trpcServer({
            endpoint: `/api/${IEP_MEETING_PLUGIN_ID}/trpc`,
            router: r,
            createContext: (_opts, c) => ({ principal: auth.principalFromHeaders(c.req.raw.headers) }),
          }),
        );
        http.use(trpcApp);
        logger.info("iep-meeting backend ready");
      },
    });
  },
});

export default iepMeetingBackendPlugin;

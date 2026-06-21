/**
 * @keystone/plugin-progress-backend — §300.320(a)(3) progress reporting. The
 * doc-type plugin shape: registers the P6 model (schema'd body + print labels,
 * so the renderer prints a report like any instrument), mounts the tRPC router
 * at /api/progress/trpc, and contributes its timeline channel so "Progress
 * update shared" (and a fired "A progress update is due" lapse) land on the
 * family rail. The recurring clock chain lives in the router's send.
 */
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { coreServices, createBackendModule, createBackendPlugin } from "@keystone/backend-plugin-api";
import type { DatabaseService } from "@keystone/backend-plugin-api";
import { documentServiceRef } from "@keystone/plugin-document-backend";
import { directoryServiceRef } from "@keystone/plugin-directory-backend";
import { matterServiceRef } from "@keystone/plugin-matter-backend";
import { timelineChannelsExtensionPoint } from "@keystone/plugin-messages-core-backend";
import {
  PROGRESS_DOC_TYPE,
  PROGRESS_PLUGIN_ID,
  PROGRESS_SECTION_LABELS,
  PROGRESS_TOPIC,
  ProgressProfile,
} from "@keystone/plugin-progress-common";
import { createProgressRouter, PROGRESS_CHANNEL } from "./router.js";

export type { ProgressRouter, ProgressReportView } from "./router.js";
export { PROGRESS_CHANNEL } from "./router.js";

export const progressBackendPlugin = createBackendPlugin({
  pluginId: PROGRESS_PLUGIN_ID,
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
        documents: documentServiceRef,
        directory: directoryServiceRef,
        matters: matterServiceRef,
      },
      async init({ http, database, accessControl, auditor, deadlines, auth, events, logger, documents, directory, matters }) {
        const db = await (database as DatabaseService).getClient();
        documents.registerModel({
          id: PROGRESS_DOC_TYPE,
          label: "Progress Report",
          classification: "B_communication",
          profileSchema: ProgressProfile,
          sectionLabels: PROGRESS_SECTION_LABELS,
        });
        const r = createProgressRouter({
          db,
          documents,
          directory,
          matters,
          accessControl,
          auditor,
          deadlines,
          onChanged: () => events.publish(PROGRESS_TOPIC),
        });
        const trpcApp = new Hono();
        trpcApp.use(
          "/trpc/*",
          trpcServer({
            endpoint: `/api/${PROGRESS_PLUGIN_ID}/trpc`,
            router: r,
            createContext: (_opts, c) => ({ principal: auth.principalFromHeaders(c.req.raw.headers) }),
          }),
        );
        http.use(trpcApp);
        logger.info("progress backend ready");
      },
    });
  },
});

/** Registers the progress audit channel on the matter rail (messages' seam). */
export const progressTimelineModule = createBackendModule({
  pluginId: "messages",
  moduleId: "progress-timeline",
  register(reg) {
    reg.registerInit({
      deps: { timeline: timelineChannelsExtensionPoint },
      init({ timeline }) {
        timeline.addChannel(PROGRESS_CHANNEL);
      },
    });
  },
});

export default progressBackendPlugin;

/**
 * @keystone/plugin-meeting-notice-backend — the §300.322 meeting-notice doc-type
 * backend plugin. Injects document + directory + core services, mounts the tRPC
 * router at /api/meeting-notice/trpc, publishes on MEETING_NOTICE_TOPIC.
 */
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { coreServices, createBackendPlugin } from "@keystone/backend-plugin-api";
import type { DatabaseService } from "@keystone/backend-plugin-api";
import { documentServiceRef } from "@keystone/plugin-document-backend";
import { directoryServiceRef } from "@keystone/plugin-directory-backend";
import {
  MEETING_NOTICE_BODY_LABELS,
  MEETING_NOTICE_DOC_TYPE,
  MEETING_NOTICE_PLUGIN_ID,
  MEETING_NOTICE_TOPIC,
  MeetingNoticeProfile,
} from "@keystone/plugin-meeting-notice-common";
import { createMeetingNoticeRouter } from "./router.js";

export type { MeetingNoticeRouter } from "./router.js";

export const meetingNoticeBackendPlugin = createBackendPlugin({
  pluginId: MEETING_NOTICE_PLUGIN_ID,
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
        documents: documentServiceRef,
        directory: directoryServiceRef,
      },
      async init({ http, database, accessControl, auditor, auth, events, logger, documents, directory }) {
        const db = await (database as DatabaseService).getClient();
        // P6: the §300.322(b) body is schema'd — every notice write validates.
        documents.registerModel({
          id: MEETING_NOTICE_DOC_TYPE,
          label: "Meeting Notice",
          classification: "A_legal",
          profileSchema: MeetingNoticeProfile,
          sectionLabels: MEETING_NOTICE_BODY_LABELS,
        });
        const r = createMeetingNoticeRouter({
          db,
          documents,
          directory,
          accessControl,
          auditor,
          onChanged: () => events.publish(MEETING_NOTICE_TOPIC),
        });
        const trpcApp = new Hono();
        trpcApp.use(
          "/trpc/*",
          trpcServer({
            endpoint: `/api/${MEETING_NOTICE_PLUGIN_ID}/trpc`,
            router: r,
            createContext: (_opts, c) => ({ principal: auth.principalFromHeaders(c.req.raw.headers) }),
          }),
        );
        http.use(trpcApp);
        logger.info("meeting-notice backend ready");
      },
    });
  },
});

export default meetingNoticeBackendPlugin;

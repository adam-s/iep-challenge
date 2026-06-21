/**
 * @keystone/plugin-pwn-backend — the PWN backend plugin. Unlike the PRIM service
 * factories, PWN is a full backend plugin (it owns a tRPC router): it injects the
 * document/workflow/directory services + the core services, builds the router
 * over a FlowStore, and mounts it at /api/pwn/trpc. A lifecycle change publishes
 * a realtime signal on PWN_TOPIC so an open parent view refetches.
 *
 * The `PwnRouter` type (from ./router) is what the frontend tRPC client imports.
 */
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { coreServices, createBackendPlugin } from "@keystone/backend-plugin-api";
import type { DatabaseService } from "@keystone/backend-plugin-api";
import { FlowStore } from "@keystone/state-machine";
import { documentServiceRef } from "@keystone/plugin-document-backend";
import { workflowServiceRef } from "@keystone/plugin-workflow-backend";
import { directoryServiceRef } from "@keystone/plugin-directory-backend";
import { PWN_BODY_LABELS, PWN_DOC_TYPE, PWN_PLUGIN_ID, PWN_TOPIC, PwnProfile } from "@keystone/plugin-pwn-common";
import { createPwnRouter } from "./router.js";

export type { PwnRouter } from "./router.js";
export { pwnFlowMachine } from "./pwnFlow.js";

export const pwnBackendPlugin = createBackendPlugin({
  pluginId: PWN_PLUGIN_ID,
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
        workflows: workflowServiceRef,
        directory: directoryServiceRef,
      },
      async init({ http, database, accessControl, auditor, auth, events, logger, documents, workflows, directory }) {
        const db = await (database as DatabaseService).getClient();
        // P6: the §300.503(b) body is schema'd — every PWN write validates.
        documents.registerModel({
          id: PWN_DOC_TYPE,
          label: "Prior Written Notice",
          classification: "A_legal",
          profileSchema: PwnProfile,
          sectionLabels: PWN_BODY_LABELS,
        });
        const pwnRouter = createPwnRouter({
          db,
          flowStore: new FlowStore(db),
          documents,
          workflows,
          directory,
          accessControl,
          auditor,
          onChanged: () => events.publish(PWN_TOPIC),
        });

        const trpcApp = new Hono();
        trpcApp.use(
          "/trpc/*",
          trpcServer({
            endpoint: `/api/${PWN_PLUGIN_ID}/trpc`,
            router: pwnRouter,
            createContext: (_opts, c) => ({ principal: auth.principalFromHeaders(c.req.raw.headers) }),
          }),
        );
        http.use(trpcApp);
        logger.info("pwn backend ready");
      },
    });
  },
});

export default pwnBackendPlugin;

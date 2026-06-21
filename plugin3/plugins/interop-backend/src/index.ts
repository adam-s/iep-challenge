/**
 * @keystone/plugin-interop-backend — the SIS interoperability plugin. Builds the
 * OneRoster client from config (unconfigured = the sync mutation refuses with a
 * precondition error — no accidental outbound calls), injects the directory +
 * matter substrates, and mounts the admin-only sync router at /api/interop/trpc.
 * A completed sync publishes the caseload topic (rosters/teams may have changed).
 */
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { coreServices, createBackendPlugin } from "@keystone/backend-plugin-api";
import type { DatabaseService } from "@keystone/backend-plugin-api";
import { directoryServiceRef } from "@keystone/plugin-directory-backend";
import { matterServiceRef } from "@keystone/plugin-matter-backend";
import { CASELOAD_TOPIC } from "@keystone/plugin-caseload-common";
import { INTEROP_PLUGIN_ID, interopConfigSchema } from "@keystone/plugin-interop-common";
import { createOneRosterHttpClient } from "./oneRosterClient.js";
import { createInteropRouter } from "./router.js";

export type { InteropRouter } from "./router.js";
export type { OneRosterClient } from "./oneRosterClient.js";
export { createOneRosterHttpClient } from "./oneRosterClient.js";
export { syncRoster, type SyncServices } from "./sync.js";
export { interopTimelineModule } from "./timelineModule.js";

export const interopBackendPlugin = createBackendPlugin({
  pluginId: INTEROP_PLUGIN_ID,
  config: interopConfigSchema,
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
        config: coreServices.config,
        directory: directoryServiceRef,
        matters: matterServiceRef,
      },
      async init({ http, database, accessControl, auditor, auth, events, logger, config, directory, matters }) {
        const db = await (database as DatabaseService).getClient();
        const baseUrl = config.getOptionalString("oneRosterBaseUrl") ?? "";
        const token = config.getOptionalString("oneRosterToken") ?? "";
        const client = baseUrl === "" ? undefined : createOneRosterHttpClient({ baseUrl, token });
        const interopRouter = createInteropRouter({
          db,
          directory,
          matters,
          accessControl,
          auditor,
          client,
          onChanged: () => {
            events.publish(CASELOAD_TOPIC); // teams/rosters may have changed
          },
        });
        const trpcApp = new Hono();
        trpcApp.use(
          "/trpc/*",
          trpcServer({
            endpoint: `/api/${INTEROP_PLUGIN_ID}/trpc`,
            router: interopRouter,
            createContext: (_opts, c) => ({ principal: auth.principalFromHeaders(c.req.raw.headers) }),
          }),
        );
        http.use(trpcApp);
        logger.info("interop backend ready", { oneRoster: baseUrl === "" ? "unconfigured" : baseUrl });
      },
    });
  },
});

export default interopBackendPlugin;

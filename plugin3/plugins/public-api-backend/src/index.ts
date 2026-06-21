/**
 * @keystone/plugin-public-api-backend — the open read API plugin (pluginId
 * "public" → mounted at /api/public). Two surfaces on one Hono sub-app:
 *   - /api/public/trpc      — internal token administration (admin-only,
 *                             session/persona auth like every other plugin);
 *   - /api/public/v1/...    — the VERSIONED public read surface, bearer-token
 *                             auth, every read scoped by the normal rights
 *                             policies for the person the token acts as.
 * The timeline route consumes the SHARED TimelineReadService — the same
 * projection instance the SPA's getMatterEvents uses, so the two surfaces
 * cannot diverge on channels or visibility.
 */
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { sql } from "drizzle-orm";
import { coreServices, createBackendPlugin } from "@keystone/backend-plugin-api";
import type { DatabaseService, DrizzleClient } from "@keystone/backend-plugin-api";
import { directoryServiceRef } from "@keystone/plugin-directory-backend";
import { matterServiceRef } from "@keystone/plugin-matter-backend";
import { documentServiceRef } from "@keystone/plugin-document-backend";
import { timelineReadServiceRef } from "@keystone/plugin-messages-core-backend";
import { PUBLIC_API_PLUGIN_ID } from "@keystone/plugin-public-api-common";
import { createTokenService } from "./tokens.js";
import { createPublicApiRouter } from "./router.js";
import { createPublicApiApp } from "./httpApi.js";

export type { PublicApiRouter } from "./router.js";
export type { TokenService, IssuedToken } from "./tokens.js";
export { createTokenService } from "./tokens.js";
export { createPublicApiApp, type PublicApiDeps } from "./httpApi.js";
export { publicApiTokens, publicApiSchemaTables } from "./schema.js";

export function ensurePublicApiTables(db: DrizzleClient): void {
  db.run(
    sql`CREATE TABLE IF NOT EXISTS public_api_tokens (
      id TEXT PRIMARY KEY,
      token_hash TEXT NOT NULL,
      person_id TEXT NOT NULL,
      label TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      last_used_at TEXT
    )`,
  );
  db.run(sql`CREATE INDEX IF NOT EXISTS idx_public_api_tokens_by_hash ON public_api_tokens (token_hash)`);
}

export const publicApiBackendPlugin = createBackendPlugin({
  pluginId: PUBLIC_API_PLUGIN_ID,
  register(reg) {
    reg.registerInit({
      deps: {
        http: coreServices.httpRouter,
        database: coreServices.database,
        accessControl: coreServices.accessControl,
        auditor: coreServices.auditor,
        auth: coreServices.auth,
        logger: coreServices.logger,
        directory: directoryServiceRef,
        matters: matterServiceRef,
        documents: documentServiceRef,
        timelineRead: timelineReadServiceRef,
      },
      async init({ http, database, accessControl, auditor, auth, logger, directory, matters, documents, timelineRead }) {
        const db = await (database as DatabaseService).getClient();
        ensurePublicApiTables(db);
        const tokens = createTokenService(db, directory);

        const app = new Hono();
        // Internal: token administration (session/persona auth, admin policy).
        app.use(
          "/trpc/*",
          trpcServer({
            endpoint: `/api/${PUBLIC_API_PLUGIN_ID}/trpc`,
            router: createPublicApiRouter({ tokens, directory, accessControl, auditor }),
            createContext: (_opts, c) => ({ principal: auth.principalFromHeaders(c.req.raw.headers) }),
          }),
        );
        // Public: the versioned bearer-token read surface.
        app.route("/", createPublicApiApp({ tokens, directory, matters, documents, accessControl, timelineRead }));
        http.use(app);
        logger.info("public read api ready", { surface: `/api/${PUBLIC_API_PLUGIN_ID}/v1` });
      },
    });
  },
});

export default publicApiBackendPlugin;

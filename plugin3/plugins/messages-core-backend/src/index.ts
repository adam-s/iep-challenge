/**
 * @keystone/plugin-messages-core-backend — the messages-core backend plugin.
 * Owns the msg_recipients table; injects document + directory + core services;
 * mounts the tRPC router at /api/messages/trpc; publishes on MESSAGES_TOPIC.
 * The inbox UI + thread assembly are deferred.
 */
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { sql } from "drizzle-orm";
import { coreServices, createBackendPlugin } from "@keystone/backend-plugin-api";
import type { DatabaseService, DrizzleClient } from "@keystone/backend-plugin-api";
import { documentServiceRef } from "@keystone/plugin-document-backend";
import { directoryServiceRef } from "@keystone/plugin-directory-backend";
import { MESSAGES_PLUGIN_ID, MESSAGES_TOPIC, type TimelineChannelRegistry } from "@keystone/plugin-messages-core-common";
import { createMessagesRouter } from "./router.js";
import { timelineChannelsExtensionPoint } from "./extensionPoint.js";
import { timelineReadServiceRef } from "./timelineRead.js";

export type { MessagesRouter } from "./router.js";
export { msgRecipients, msgMessages, messagesSchemaTables } from "./schema.js";
export { timelineChannelsExtensionPoint } from "./extensionPoint.js";
export { timelineReadServiceRef, timelineReadServiceFactory, STAFF_KINDS, type TimelineReadService } from "./timelineRead.js";

function ensureMessageTables(db: DrizzleClient): void {
  db.run(
    sql`CREATE TABLE IF NOT EXISTS msg_recipients (
      document_id TEXT NOT NULL,
      party_id TEXT NOT NULL,
      role TEXT NOT NULL,
      delivered_at TEXT NOT NULL,
      read_at TEXT,
      pinned_at TEXT,
      snoozed_until TEXT,
      archived_at TEXT,
      PRIMARY KEY (document_id, party_id)
    )`,
  );
  db.run(sql`CREATE INDEX IF NOT EXISTS idx_msg_recipients_party_delivered ON msg_recipients (party_id, delivered_at)`);
  db.run(
    sql`CREATE TABLE IF NOT EXISTS msg_messages (
      document_id TEXT PRIMARY KEY,
      thread_root_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
  );
  db.run(sql`CREATE INDEX IF NOT EXISTS idx_msg_messages_by_thread ON msg_messages (thread_root_id, created_at)`);
}

export { ensureMessageTables };

export const messagesCoreBackendPlugin = createBackendPlugin({
  pluginId: MESSAGES_PLUGIN_ID,
  register(reg) {
    // The timeline-channel slot — flow plugins' modules add their audit channel
    // here (modules init before the plugin, so the set is complete by init).
    const channels = new Set<string>();
    const registry: TimelineChannelRegistry = { addChannel: (channel) => void channels.add(channel) };
    reg.registerExtensionPoint(timelineChannelsExtensionPoint, registry);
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
        timelineRead: timelineReadServiceRef,
      },
      async init({ http, database, accessControl, auditor, auth, events, logger, documents, directory, timelineRead }) {
        const db = await (database as DatabaseService).getClient();
        ensureMessageTables(db);
        // Hand the contributed channel set to the SHARED projection service
        // (modules init first, so the set is complete here). The public read
        // API projects through the same instance's root context.
        timelineRead.addChannels([...channels]);
        const r = createMessagesRouter({
          db,
          documents,
          directory,
          accessControl,
          auditor,
          timelineRead,
          onSent: () => events.publish(MESSAGES_TOPIC),
        });
        const trpcApp = new Hono();
        trpcApp.use(
          "/trpc/*",
          trpcServer({
            endpoint: `/api/${MESSAGES_PLUGIN_ID}/trpc`,
            router: r,
            createContext: (_opts, c) => ({ principal: auth.principalFromHeaders(c.req.raw.headers) }),
          }),
        );
        http.use(trpcApp);
        logger.info("messages-core backend ready");
      },
    });
  },
});

export default messagesCoreBackendPlugin;

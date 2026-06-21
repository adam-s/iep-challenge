/**
 * The hello backend — the paradigm backend plugin. The plugin:
 *   - owns the `greetings` extension point (seeded; a module adds one);
 *   - on init, ensures the Drizzle tables, builds the tRPC router over the
 *     injected services (access-control, auditor, database) + a FlowStore for
 *     the greeter machine, and mounts the router on the Hono httpRouter at
 *     `/api/hello/trpc` with a context that resolves the principal from the
 *     auth service.
 * A bundled module contributes a second greeting — proving the
 * module → extension-point → plugin path (modules init first).
 *
 * The `HelloRouter` type (exported from ./router) is what the frontend tRPC
 * client imports, type-only, for end-to-end typing.
 */
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { sql } from "drizzle-orm";
import {
  coreServices,
  createBackendModule,
  createBackendPlugin,
} from "@keystone/backend-plugin-api";
import { FlowStore } from "@keystone/state-machine";
import { HELLO_NOTICES_TOPIC, HELLO_PLUGIN_ID, helloConfigSchema } from "@keystone/plugin-hello-common";
import { createHelloRouter } from "./router.js";
import { greetingsExtensionPoint, type GreetingsExtensionPoint } from "./greetings.js";

export { greetingsExtensionPoint } from "./greetings.js";
export type { GreetingsExtensionPoint } from "./greetings.js";
export type { HelloRouter } from "./router.js";

export const helloBackendPlugin = createBackendPlugin({
  pluginId: HELLO_PLUGIN_ID,
  config: helloConfigSchema,
  register(reg) {
    // The extension point's contributions (the module appends here); the base
    // pool now comes from config (greetings was a hardcoded array before).
    const extraGreetings: string[] = [];
    const ext: GreetingsExtensionPoint = { addGreeting: (text) => extraGreetings.push(text) };
    reg.registerExtensionPoint(greetingsExtensionPoint, ext);

    reg.registerInit({
      deps: {
        http: coreServices.httpRouter,
        database: coreServices.database,
        accessControl: coreServices.accessControl,
        auditor: coreServices.auditor,
        deadlines: coreServices.deadlines,
        auth: coreServices.auth,
        logger: coreServices.logger,
        config: coreServices.config,
        events: coreServices.events,
      },
      async init({ http, database, accessControl, auditor, deadlines, auth, logger, config, events }) {
        const db = await database.getClient();
        db.run(
          sql`CREATE TABLE IF NOT EXISTS hello_greetings (
            principal_id TEXT PRIMARY KEY,
            hits INTEGER NOT NULL DEFAULT 0,
            last_note TEXT
          )`,
        );
        db.run(
          sql`CREATE TABLE IF NOT EXISTS hello_notices (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            author_id TEXT NOT NULL,
            text TEXT NOT NULL,
            at TEXT NOT NULL
          )`,
        );
        // Config out of code: greetings + the floored maxHits come from the
        // resolved config section (defaults live in the -common schema).
        const greetings = [...(config.getOptional<string[]>("greetings") ?? []), ...extraGreetings];
        const maxHits = config.getOptionalNumber("maxHits") ?? 100;
        const flowStore = new FlowStore(db);
        const helloRouter = createHelloRouter({
          db,
          flowStore,
          accessControl,
          auditor,
          deadlines,
          greetings,
          maxHits,
          onNoticePosted: () => events.publish(HELLO_NOTICES_TOPIC),
        });

        // Mount the tRPC router on the plugin's Hono httpRouter at /api/hello/trpc.
        const trpcApp = new Hono();
        trpcApp.use(
          "/trpc/*",
          trpcServer({
            endpoint: `/api/${HELLO_PLUGIN_ID}/trpc`,
            router: helloRouter,
            createContext: (_opts, c) => ({
              principal: auth.principalFromHeaders(c.req.raw.headers),
            }),
          }),
        );
        http.use(trpcApp);

        logger.info("hello backend ready", { greetings: greetings.length, maxHits });
      },
    });
  },
});

/** A module that contributes an extra greeting before the plugin inits. */
export const helloExtraGreetingsModule = createBackendModule({
  pluginId: HELLO_PLUGIN_ID,
  moduleId: "extra-greetings",
  register(reg) {
    reg.registerInit({
      deps: { greetings: greetingsExtensionPoint },
      init({ greetings }) {
        greetings.addGreeting("¡Hola desde el módulo!");
      },
    });
  },
});

export default helloBackendPlugin;

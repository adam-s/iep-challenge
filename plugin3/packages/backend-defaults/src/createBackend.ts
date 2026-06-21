/**
 * createBackend — the batteries-included entrypoint. Wires the default
 * services, owns the Hono app + HTTP server (served on Node via
 * `@hono/node-server`), and exposes the same add()/start()/stop() shape as
 * the specialized backend. An app backend does:
 * `const backend = createBackend(); backend.add(helloPlugin); backend.start();`
 *
 * Hono is runtime-agnostic — the same app.fetch handler runs on Node, Bun,
 * Deno, or the edge; we only swap the server adapter.
 */
import type { Server } from "node:http";
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { serve } from "@hono/node-server";
import { createSpecializedBackend, type Backend } from "@keystone/backend-app-api";
import type { BackendFeature } from "@keystone/backend-plugin-api";
import { readConfig } from "@keystone/config";
import { loadConfigData } from "@keystone/config/node";
import { staticSource } from "@keystone/config-schema";
import { defaultServiceFactories } from "./services.js";
import { deadlineSweeperPlugin } from "./deadlineSweeper.js";
import { createRealtimeBus } from "./realtimeBus.js";

/** One config overlay: inline `data` or a YAML/JSON `file`. */
export interface ConfigLayerInput {
  readonly id: string;
  readonly data?: Record<string, unknown>;
  readonly file?: string;
}

export interface CreateBackendOptions {
  /** App config tree (e.g. { backend: { port: 7007 }, hello: { banner: "Hi" } }) — the base layer. */
  readonly config?: Record<string, unknown>;
  /** Alternatively, load the base config from a YAML/JSON file (takes precedence over `config`). */
  readonly configFile?: string;
  /**
   * Ordered overlays applied over the base, lowest-authority first
   * (e.g. [federal, state, district]). An overlay may TIGHTEN a `.floor()`
   * field but never loosen it; non-floor fields are last-write-wins.
   */
  readonly configLayers?: ReadonlyArray<ConfigLayerInput>;
}

export interface KeystoneBackend {
  readonly app: Hono;
  add(feature: BackendFeature): void;
  start(): Promise<void>;
  stop(): Promise<void>;
  /** The visibility-projected config the SPA receives (also served at GET /api/config). */
  frontendConfig(): Readonly<Record<string, unknown>>;
}

export function createBackend(options: CreateBackendOptions = {}): KeystoneBackend {
  const baseData =
    options.configFile !== undefined ? loadConfigData(options.configFile) : options.config ?? {};
  const cfg = readConfig(baseData);
  const app = new Hono();

  // The layered config Source the boot engine resolves per contributed schema:
  // the base config first, then each overlay (lowest-authority first).
  const configSource = staticSource([
    { id: "base", value: baseData },
    ...(options.configLayers ?? []).map((l) => ({
      id: l.id,
      value: l.file !== undefined ? loadConfigData(l.file) : l.data ?? {},
    })),
  ]);

  const events = createRealtimeBus();

  const backend: Backend = createSpecializedBackend({
    defaultServiceFactories: defaultServiceFactories({ config: cfg, app, events }),
    configSource,
  });

  // The compliance-clock loop — sweeps the deadlines table and fires due rows
  // (audit row with the armed notice + realtime signal). Part of the default
  // composition, like the SSE endpoint below.
  backend.add(deadlineSweeperPlugin);

  // Serve the visibility-projected config to the SPA. Read lazily per request
  // (the resolution is populated during start(), before any request arrives).
  app.get("/api/config", (c) => c.json(backend.frontendConfig()));

  // Realtime: stream the requested topics as SSE. A plugin publishes a "changed"
  // signal on its topic; subscribed SPA clients invalidate + refetch.
  //
  // SECURITY/CONTRACT: the channel is SIGNAL-ONLY by construction — we forward a
  // fixed empty payload, NEVER the publish `data`, so a future publish(topic,
  // secret) can't leak over SSE; clients refetch the authorized query. Topics
  // are client-supplied and namespaced; we allow only a safe charset (CR/LF
  // would break the `event:` field). /api/events is currently UNAUTHENTICATED
  // (public "changed" signals); per-principal/private topics need a per-topic
  // authorizer + an EventSource persona workaround — a deferred seam.
  app.get("/api/events", (c) => {
    const topics = (c.req.query("topics") ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter((t) => /^[\w./:-]+$/.test(t));
    return streamSSE(c, async (stream) => {
      const offs = topics.map((topic) =>
        events.subscribe(topic, () => void stream.writeSSE({ event: topic, data: "{}" })),
      );
      // Abortable sleep: resolves on the heartbeat interval OR on disconnect, and
      // clears the timer on disconnect so no timer dangles.
      let aborted = false;
      let onAbort: () => void = () => {};
      const abortedSignal = new Promise<void>((r) => (onAbort = r));
      stream.onAbort(() => {
        aborted = true;
        onAbort();
      });
      const heartbeatSleep = () =>
        new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 25_000);
          void abortedSignal.then(() => {
            clearTimeout(timer);
            resolve();
          });
        });
      try {
        await stream.writeSSE({ event: "ready", data: "{}" }); // subscription is live
        // Heartbeat keeps live connections through idle proxies AND forces a
        // periodic write so a dead/half-open socket eventually fails and aborts
        // (without it, a vanished client would leak its subscription forever).
        while (!aborted) {
          await heartbeatSleep();
          if (aborted) break;
          await stream.writeSSE({ event: "ping", data: "{}" });
        }
      } finally {
        for (const off of offs) off();
      }
    });
  });

  let server: Server | undefined;

  return {
    app,
    add: (feature) => backend.add(feature),
    frontendConfig: () => backend.frontendConfig(),
    async start() {
      await backend.start();
      const port = cfg.getOptionalNumber("backend.port") ?? 7007;
      await new Promise<void>((resolve) => {
        server = serve({ fetch: app.fetch, port }, () => {
          // eslint-disable-next-line no-console
          console.info(`[info] backend listening on http://localhost:${port}`);
          resolve();
        }) as Server;
      });
    },
    async stop() {
      if (server !== undefined) {
        // Force-close keep-alive / SSE sockets first, else close() hangs waiting
        // for long-lived connections to drain on their own.
        server.closeAllConnections?.();
        await new Promise<void>((resolve, reject) =>
          server!.close((err) => (err ? reject(err) : resolve())),
        );
      }
      await backend.stop();
    },
  };
}

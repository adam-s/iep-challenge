/**
 * Integration test for the WIRED config path through a real backend boot:
 * a plugin contributes a schema → #resolveConfig composes + layer-merges +
 * floor-enforces it → coreServices.config delivers the plugin's own section →
 * the frontend projection (served at GET /api/config) ships only `.frontend()`
 * leaves. The pure units are tested in @keystone/config-schema; this proves the
 * seams that only exist once a backend boots. Uses an ephemeral port (0) and
 * always stops the server.
 */
import { describe, it, expect } from "vitest";
import {
  coreServices,
  createBackendPlugin,
  type RootConfigResolutionService,
} from "@keystone/backend-plugin-api";
import type { Config } from "@keystone/config";
import { c } from "@keystone/config-schema";
import { createBackend } from "./createBackend.js";

const base = { backend: { port: 0, database: { path: ":memory:" } } };

describe("createBackend — config resolution + projection (integration)", () => {
  it("resolves a contributed schema through boot; an overlay can't loosen a defaulted floor; only .frontend() ships", async () => {
    let cfg: Config | undefined;
    let resolution: RootConfigResolutionService | undefined;
    const probe = createBackendPlugin({
      pluginId: "probe",
      config: c.object({
        maxHits: c.number().default(100).floor(),
        banner: c.string().default("Welcome").frontend(),
        apiToken: c.string().default("sk-secret").secret(),
      }),
      register(reg) {
        reg.registerInit({
          deps: { config: coreServices.config, res: coreServices.rootConfigResolution },
          init({ config, res }) {
            cfg = config;
            resolution = res;
          },
        });
      },
    });

    const backend = createBackend({
      config: base,
      // district overlay tries to RAISE the cap (loosen) — must be rejected.
      configLayers: [{ id: "district", data: { probe: { maxHits: 99999 } } }],
    });
    backend.add(probe);
    try {
      await backend.start();

      // coreServices.config delivers the plugin's own resolved section.
      expect(cfg?.getOptionalNumber("maxHits")).toBe(100); // overlay raise rejected → default floor holds
      expect(cfg?.getOptionalString("banner")).toBe("Welcome");

      // rootConfigResolution was overridden with the real resolution (not the empty default).
      const section = resolution?.sections["probe"] as { maxHits?: number } | undefined;
      expect(section?.maxHits).toBe(100);
      expect(resolution?.provenance.get(".probe.maxHits")).toBe("default");

      // GET /api/config ships ONLY the .frontend() banner — never maxHits (backend) or apiToken (secret).
      const res = await backend.app.fetch(new Request("http://x/api/config"));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ probe: { banner: "Welcome" } });
      expect(backend.frontendConfig()).toEqual({ probe: { banner: "Welcome" } });
    } finally {
      await backend.stop();
    }
  });

  it("a plugin with no schema gets an empty Config; a tightening overlay is honored", async () => {
    let bareCfg: Config | undefined;
    let cappedCfg: Config | undefined;
    const bare = createBackendPlugin({
      pluginId: "bare",
      register(reg) {
        reg.registerInit({ deps: { config: coreServices.config }, init: ({ config }) => void (bareCfg = config) });
      },
    });
    const capped = createBackendPlugin({
      pluginId: "capped",
      config: c.object({ maxHits: c.number().default(100).floor() }),
      register(reg) {
        reg.registerInit({ deps: { config: coreServices.config }, init: ({ config }) => void (cappedCfg = config) });
      },
    });
    const backend = createBackend({
      config: base,
      configLayers: [{ id: "district", data: { capped: { maxHits: 5 } } }], // lower the cap — allowed
    });
    backend.add(bare);
    backend.add(capped);
    try {
      await backend.start();
      expect(bareCfg?.keys()).toEqual([]); // no schema → empty Config, not a throw
      expect(cappedCfg?.getOptionalNumber("maxHits")).toBe(5); // tighten honored
      expect(backend.frontendConfig()).toEqual({}); // nothing marked .frontend()
    } finally {
      await backend.stop();
    }
  });

  it("stop() resolves promptly with an open SSE connection (no heartbeat-length hang)", async () => {
    const backend = createBackend({ config: base });
    await backend.start();
    const res = await backend.app.fetch(new Request("http://x/api/events?topics=t"));
    const reader = res.body?.getReader();
    if (reader === undefined) throw new Error("no SSE body");
    // Read past `ready` so the handler is in its heartbeat hold-open; do NOT cancel.
    const decoder = new TextDecoder();
    let buf = "";
    while (!buf.includes("event: ready")) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
    }
    const start = performance.now();
    await backend.stop();
    expect(performance.now() - start).toBeLessThan(5_000); // well under the 25s heartbeat
    await reader.cancel().catch(() => {});
  });
});

import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import examplePlugin, { gatesApiRef } from "./index.js";

describe("@plugin/plugin-example — end-to-end contract test", () => {
  it("activates and exposes its config section through the merged config", async () => {
    const { resolver } = await createTestHost({
      plugins: [examplePlugin],
      layers: [
        [
          "federal",
          {
            gates: [
              { id: "OBL-007", severity: "block" },
              { id: "OBL-008", severity: "block" },
            ],
          },
        ],
      ],
    });
    const merged = (await resolver.layers()).value as {
      gates: { id: string; severity: string }[];
    };
    expect(merged.gates).toHaveLength(2);
    expect(merged.gates[0]).toEqual({ id: "OBL-007", severity: "block" });
  });

  it("registers GatesApi via gatesApiRef; consumers can read severity", async () => {
    const { host } = await createTestHost({
      plugins: [examplePlugin],
      layers: [
        [
          "federal",
          {
            gates: [
              { id: "OBL-007", severity: "warn" },
              { id: "OBL-008", severity: "block" },
            ],
          },
        ],
      ],
    });
    const api = host.apiRegistry.get(gatesApiRef);
    expect(api.eval("OBL-007")).toBe("warn");
    expect(api.eval("OBL-008")).toBe("block");
    expect(api.eval("OBL-MISSING")).toBeNull();
    expect([...api.listIds()].sort()).toEqual(["OBL-007", "OBL-008"]);
  });

  it("enforces the severity floor across layers (block in federal stays block)", async () => {
    const { resolver } = await createTestHost({
      plugins: [examplePlugin],
      layers: [
        [
          "federal",
          { gates: [{ id: "OBL-007", severity: "block" }] },
        ],
        [
          "district",
          { gates: [{ id: "OBL-007", severity: "off" }] }, // tries to loosen
        ],
      ],
    });
    const merged = (await resolver.layers()).value as {
      gates: { id: string; severity: string }[];
    };
    expect(merged.gates[0]?.severity).toBe("block"); // floor wins
  });

  it("allows district to narrow further if federal is the looser side", async () => {
    const { resolver } = await createTestHost({
      plugins: [examplePlugin],
      layers: [
        ["federal", { gates: [{ id: "OBL-007", severity: "warn" }] }],
        ["district", { gates: [{ id: "OBL-007", severity: "block" }] }],
      ],
    });
    const merged = (await resolver.layers()).value as {
      gates: { id: string; severity: string }[];
    };
    expect(merged.gates[0]?.severity).toBe("block"); // tighter wins
  });

  it("merges gates by id across layers (district adds a new gate)", async () => {
    const { resolver } = await createTestHost({
      plugins: [examplePlugin],
      layers: [
        ["federal", { gates: [{ id: "OBL-007", severity: "block" }] }],
        ["district", { gates: [{ id: "OBL-D-01", severity: "warn" }] }],
      ],
    });
    const merged = (await resolver.layers()).value as {
      gates: { id: string; severity: string }[];
    };
    expect(merged.gates.map((g) => g.id).sort()).toEqual([
      "OBL-007",
      "OBL-D-01",
    ]);
  });

  it("plugin manifest declares all contributions correctly", () => {
    expect(examplePlugin.id).toBe("example");
    expect(examplePlugin.version).toBe("1.0.0");
    expect(examplePlugin.contributes.permissions).toContain(
      "example.gates:edit",
    );
    expect(examplePlugin.contributes.auditEmitters).toContain(
      "example.gate.severity_changed",
    );
    expect(examplePlugin.contributes.apiRefs).toHaveLength(1);
    expect(examplePlugin.contributes.extensionPoints).toHaveLength(1);
    expect(examplePlugin.contributes.sections).toBeDefined();
    expect(Object.keys(examplePlugin.contributes.serverActions ?? {})).toEqual([
      "recordAck",
    ]);
  });

  it("recordAck server action is reachable via the host's registry", async () => {
    const { host } = await createTestHost({
      plugins: [examplePlugin],
      layers: [
        [
          "federal",
          { gates: [{ id: "OBL-007", severity: "block" }] },
        ],
      ],
    });
    expect(host.serverActionRegistry.has("example.recordAck")).toBe(true);
    const result = await host.serverActionRegistry.run<{
      gateId: string;
      ackedBy: string;
      ackedAt: string;
    }>(
      "example.recordAck",
      { gateId: "OBL-007", note: "ack from test" },
      { actor: "test-user" },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.gateId).toBe("OBL-007");
      expect(result.value.ackedBy).toBe("test-user");
      expect(result.value.ackedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    }
  });

  it("gateAck state machine is reachable + transitions FLIP-style", async () => {
    const { host } = await createTestHost({
      plugins: [examplePlugin],
      layers: [["federal", { gates: [] }]],
    });
    expect(host.stateMachineRegistry.has("example.gateAck")).toBe(true);
    const actor = host.stateMachineRegistry.create("example.gateAck");
    expect(actor.getSnapshot().value).toBe("unack");
    host.stateMachineRegistry.send(actor, { type: "ACK" });
    expect(actor.getSnapshot().value).toBe("acked");
    host.stateMachineRegistry.send(actor, { type: "RESET" });
    expect(actor.getSnapshot().value).toBe("unack");
  });

  it("recordAck emits a begin + success audit pair", async () => {
    const { host } = await createTestHost({
      plugins: [examplePlugin],
      layers: [
        ["federal", { gates: [{ id: "OBL-007", severity: "block" }] }],
      ],
    });
    await host.serverActionRegistry.run(
      "example.recordAck",
      { gateId: "OBL-007" },
      { actor: "auditor-test" },
    );
    const records = host.auditor.writer.drain();
    expect(records.map((r) => r.outcome)).toEqual(["begin", "success"]);
    expect(records[0]?.eventId).toBe("example.gate.severity_changed");
    expect(records[0]?.pluginId).toBe("example");
    expect(records[0]?.meta?.["gateId"]).toBe("OBL-007");
    expect(records[1]?.meta).toMatchObject({
      result: {
        gateId: "OBL-007",
        ackedBy: "auditor-test",
      },
    });
  });

  it("contributes the meetings Drizzle table under example_meetings SQL name", async () => {
    const { host } = await createTestHost({
      plugins: [examplePlugin],
      layers: [["base", { gates: [] }]],
    });
    expect(host.tableRegistry.has("example_meetings")).toBe(true);
    const entry = host.tableRegistry.get("example_meetings");
    expect(entry?.pluginId).toBe("example");
    expect(entry?.localName).toBe("meetings");
    expect(host.tableRegistry.forPlugin("example").map((e) => e.sqlName)).toEqual(
      ["example_meetings"],
    );
  });

  it("ctx.db.tables exposes only this plugin's contributed tables", async () => {
    let observed: readonly string[] | undefined;
    const captureDb = (await import("@plugin/core")).definePlugin({
      id: "capture",
      version: "1",
      contributes: {},
      consumes: [],
      activate(ctx) {
        observed = Object.keys(ctx.db.tables);
      },
    });
    // capture has zero tables; example has one (meetings); both
    // share a host but the scoping isolates.
    const { host } = await createTestHost({
      plugins: [examplePlugin, captureDb],
      layers: [["base", { gates: [] }]],
    });
    expect(observed).toEqual([]);
    // example's own ctx.db.tables (verified via the registry's
    // forPlugin slice — that's exactly what makeDbContext reads):
    const exampleScoped = host.tableRegistry
      .forPlugin("example")
      .map((e) => e.localName)
      .sort();
    expect(exampleScoped).toEqual(["meetings"]);
  });

  it("ctx.db.client() returns a live Drizzle SQLite client from the default test host", async () => {
    // D-0042: createTestHost provides an in-memory SQLite by default
    // and passes it to activate as `dbClient`. Plugins call
    // ctx.db.client() and get a usable Drizzle handle. The
    // pre-D-0042 contract (throws when DATABASE_URL is unset) is
    // superseded.
    let captured: unknown;
    const dbToucher = (await import("@plugin/core")).definePlugin({
      id: "db-toucher",
      version: "1",
      contributes: {},
      activate(ctx) {
        captured = ctx.db.client();
      },
    });
    await createTestHost({
      plugins: [dbToucher],
      layers: [["base", {}]],
    });
    expect(captured).toBeDefined();
    expect(typeof captured).toBe("object");
  });

  it("recordAck rejects bad input via a typed error result", async () => {
    const { host } = await createTestHost({
      plugins: [examplePlugin],
      layers: [["federal", { gates: [] }]],
    });
    const result = await host.serverActionRegistry.run(
      "example.recordAck",
      { gateId: "" },
      { actor: "u" },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("input validation failed");
      expect(result.error).toContain("gateId");
    }
  });
});

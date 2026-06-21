import { describe, expect, it, beforeEach } from "vitest";
import { createTestHost } from "@plugin/runtime";
import examplePlugin, {
  gateRenderersExtensionPoint,
} from "@plugin/plugin-example";
import consumerPlugin, { observed } from "./index.js";

describe("@plugin/plugin-consumer — cross-plugin contract", () => {
  beforeEach(() => {
    // Reset module-scope state between tests.
    (observed as { knownGateIds: readonly string[] }).knownGateIds = [];
    (observed as { firstSeverity: string | null }).firstSeverity = null;
  });

  it("consumer activates AFTER example (topological sort on consumes)", async () => {
    const { host } = await createTestHost({
      plugins: [consumerPlugin, examplePlugin], // intentionally reversed
      layers: [
        [
          "federal",
          { gates: [{ id: "OBL-007", severity: "warn" }] },
        ],
      ],
    });
    expect(host.activationOrder).toEqual(["example", "consumer"]);
  });

  it("consumer reads gates via gatesApiRef.eval / .listIds", async () => {
    await createTestHost({
      plugins: [examplePlugin, consumerPlugin],
      layers: [
        [
          "federal",
          {
            gates: [
              { id: "OBL-001", severity: "block" },
              { id: "OBL-002", severity: "warn" },
            ],
          },
        ],
      ],
    });
    expect([...observed.knownGateIds].sort()).toEqual([
      "OBL-001",
      "OBL-002",
    ]);
    expect(observed.firstSeverity).toBe("block");
  });

  it("consumer's renderer contribution is visible to example's consume()", async () => {
    const { host } = await createTestHost({
      plugins: [examplePlugin, consumerPlugin],
      layers: [["federal", { gates: [] }]],
    });
    const renderers = host.extensionPointRegistry.consume(
      gateRenderersExtensionPoint,
    );
    expect(renderers).toHaveLength(1);
    expect(renderers[0]?.kind).toBe("consumer-renderer");
    expect(renderers[0]?.render({ id: "X", severity: "warn" })).toBe(
      "[consumer] X: warn",
    );
  });

  it("ordering is deterministic regardless of plugins[] order", async () => {
    const orderA = (
      await createTestHost({
        plugins: [examplePlugin, consumerPlugin],
        layers: [["L", { gates: [] }]],
      })
    ).host.activationOrder;
    const orderB = (
      await createTestHost({
        plugins: [consumerPlugin, examplePlugin],
        layers: [["L", { gates: [] }]],
      })
    ).host.activationOrder;
    // Both produce the same topo order: example before consumer.
    expect(orderA).toEqual(orderB);
    expect(orderA).toEqual(["example", "consumer"]);
  });

  it("end-to-end: full chain — schema validates, ApiRef wires, extension point gets contribution", async () => {
    const { host, resolver } = await createTestHost({
      plugins: [examplePlugin, consumerPlugin],
      layers: [
        [
          "federal",
          {
            gates: [
              { id: "OBL-001", severity: "block" },
              { id: "OBL-002", severity: "warn", citation: "20 USC §1414" },
            ],
          },
        ],
      ],
    });

    // Merged config has the gates.
    const merged = (await resolver.layers()).value as {
      gates: { id: string; severity: string }[];
    };
    expect(merged.gates).toHaveLength(2);

    // ApiRef wired and queryable.
    const gatesApi = host.apiRegistry.ids();
    expect(gatesApi).toContain("plugin.example.gates");

    // Extension point received the contribution.
    expect(host.extensionPointRegistry.size(gateRenderersExtensionPoint)).toBe(1);

    // The activation order is deterministic.
    expect(host.activationOrder).toEqual(["example", "consumer"]);
  });
});

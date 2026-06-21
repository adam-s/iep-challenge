// Phase-7.2 snapshot: every plugin-contributed SQL table with its
// owning plugin id and local name. Pins the schema surface so a
// dropped table or a renamed SQL name shows up in PR review.
import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import examplePlugin from "@plugin/plugin-example";
import audiencesPlugin from "@plugin/plugin-audiences";
import consumerPlugin from "@plugin/plugin-consumer";

describe("tables graph", () => {
  it("matches the committed tables-graph snapshot", async () => {
    const { host } = await createTestHost({
      plugins: [examplePlugin, consumerPlugin, audiencesPlugin],
      layers: [["base", { gates: [], audiences: [] }]],
    });
    const graph = host.tableRegistry.list().map((entry) => ({
      sqlName: entry.sqlName,
      pluginId: entry.pluginId,
      localName: entry.localName,
    }));
    expect(graph).toMatchSnapshot();
  });
});

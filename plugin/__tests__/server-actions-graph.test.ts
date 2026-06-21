// Phase-7.1 snapshot: every server action installed by the full
// plugin set, with its qualified name + owning plugin. Diff-on-commit
// makes added/renamed/removed actions visible in PR review.
import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import examplePlugin from "@plugin/plugin-example";
import audiencesPlugin from "@plugin/plugin-audiences";
import consumerPlugin from "@plugin/plugin-consumer";

describe("server actions graph", () => {
  it("matches the committed server-actions snapshot", async () => {
    const { host } = await createTestHost({
      plugins: [examplePlugin, consumerPlugin, audiencesPlugin],
      layers: [["base", { gates: [], audiences: [] }]],
    });
    const graph = host.serverActionRegistry.list().map((entry) => ({
      qualified: entry.qualifiedName,
      pluginId: entry.pluginId,
      localName: entry.localName,
    }));
    expect(graph).toMatchSnapshot();
  });
});

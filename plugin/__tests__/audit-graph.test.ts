// Phase-7.4 snapshot: declared audit channels per plugin. Pins
// every channel the installed plugins claim, so adding/removing one
// shows up in PR review.
import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import examplePlugin from "@plugin/plugin-example";
import audiencesPlugin from "@plugin/plugin-audiences";
import consumerPlugin from "@plugin/plugin-consumer";

describe("audit channel graph", () => {
  it("matches the committed audit-channels snapshot", async () => {
    const { host } = await createTestHost({
      plugins: [examplePlugin, consumerPlugin, audiencesPlugin],
      layers: [["base", { gates: [], audiences: [] }]],
    });
    const channels: Record<string, readonly string[]> = {};
    for (const plugin of host.plugins) {
      channels[plugin.id] = [...(plugin.contributes.auditEmitters ?? [])].sort();
    }
    expect(channels).toMatchSnapshot();
  });
});

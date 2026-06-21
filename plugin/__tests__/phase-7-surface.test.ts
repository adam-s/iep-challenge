// Phase-7 final surface snapshot: every heavy contribution across
// every installed plugin, in one diff-friendly graph. Captures
// server actions, state machines, tables, audit channels, and
// realtime topics — all the contribution types Phase 7 unlocked.
import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import examplePlugin from "@plugin/plugin-example";
import audiencesPlugin from "@plugin/plugin-audiences";
import consumerPlugin from "@plugin/plugin-consumer";

describe("phase-7 surface", () => {
  it("matches the committed phase-7 surface snapshot", async () => {
    const { host } = await createTestHost({
      plugins: [examplePlugin, consumerPlugin, audiencesPlugin],
      layers: [["base", { gates: [], audiences: [] }]],
    });
    const surface = {
      serverActions: host.serverActionRegistry.list().map((e) => ({
        qualified: e.qualifiedName,
        plugin: e.pluginId,
      })),
      stateMachines: host.stateMachineRegistry.list().map((e) => ({
        qualified: e.qualifiedName,
        plugin: e.pluginId,
      })),
      tables: host.tableRegistry.list().map((e) => ({
        sqlName: e.sqlName,
        plugin: e.pluginId,
      })),
      realtimeTopics: host.realtimeBus.list().map((e) => ({
        qualified: e.qualifiedName,
        plugin: e.pluginId,
      })),
      auditChannels: host.plugins.flatMap((p) =>
        (p.contributes.auditEmitters ?? []).map((c) => ({
          channel: c,
          plugin: p.id,
        })),
      ),
    };
    expect(surface).toMatchSnapshot();
  });
});

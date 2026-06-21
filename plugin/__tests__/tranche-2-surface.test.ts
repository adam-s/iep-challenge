// Tranche-2 close-out snapshot — pins the four config plugins +
// two modules + every contribution they bring (ApiRefs, extension
// points, server actions, tables, realtime topics).
import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import examplePlugin from "@plugin/plugin-example";
import audiencesPlugin from "@plugin/plugin-audiences";
import consumerPlugin from "@plugin/plugin-consumer";
import directoryPlugin from "@plugin/plugin-directory";
import templatesPlugin from "@plugin/plugin-templates";
import routingPlugin from "@plugin/plugin-routing";
import personasPlugin from "@plugin/plugin-personas";
import markdownModule from "@plugin/templates-module-markdown";
import rightsGraphModule from "@plugin/audiences-module-rights-graph";

describe("tranche-2 surface", () => {
  it("matches the committed tranche-2 surface snapshot", async () => {
    const { host } = await createTestHost({
      plugins: [
        examplePlugin,
        consumerPlugin,
        audiencesPlugin,
        directoryPlugin,
        templatesPlugin,
        routingPlugin,
        personasPlugin,
        markdownModule,
        rightsGraphModule,
      ],
      layers: [
        [
          "base",
          {
            gates: [],
            audiences: [],
            directory: [],
            templates: [],
            routing: [],
            personas: [],
          },
        ],
      ],
    });
    const surface = {
      plugins: [...host.activationOrder].sort(),
      apiRefs: [...host.apiRegistry.ids()].sort(),
      extensionPoints: [...host.extensionPointRegistry.ids()].sort(),
      serverActions: host.serverActionRegistry.list().map((e) => e.qualifiedName).sort(),
      tables: host.tableRegistry.list().map((e) => e.sqlName).sort(),
      realtimeTopics: host.realtimeBus.list().map((e) => e.qualifiedName).sort(),
    };
    expect(surface).toMatchSnapshot();
  });
});

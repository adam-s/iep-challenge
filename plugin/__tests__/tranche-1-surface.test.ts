// Tranche-1 final snapshot: the host's complete service + plugin
// surface. Pins every service exposed at boot + every plugin
// activated + the rights enums lifted from the parent.
import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import { EDGE_PREDICATES, PERSONA_KINDS } from "@plugin/domain-rights";
import examplePlugin from "@plugin/plugin-example";
import audiencesPlugin from "@plugin/plugin-audiences";
import consumerPlugin from "@plugin/plugin-consumer";
import directoryPlugin from "@plugin/plugin-directory";

describe("tranche-1 surface", () => {
  it("matches the committed tranche-1 surface snapshot", async () => {
    const { host } = await createTestHost({
      plugins: [
        examplePlugin,
        consumerPlugin,
        audiencesPlugin,
        directoryPlugin,
      ],
      layers: [
        [
          "base",
          {
            gates: [],
            audiences: [],
            directory: [
              { id: "fam1", kind: "family", displayName: "Pat" },
              { id: "cm1", kind: "case_manager", displayName: "Casey" },
            ],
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
      rightsEnums: {
        EDGE_PREDICATES: [...EDGE_PREDICATES],
        PERSONA_KINDS: [...PERSONA_KINDS],
      },
    };
    expect(surface).toMatchSnapshot();
  });
});

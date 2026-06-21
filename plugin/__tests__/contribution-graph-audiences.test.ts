// Phase-6.2 snapshot: the audiences plugin's contribution graph.
//
// A second feature plugin sized to exercise schema shapes plugin-example
// didn't (nested object inside a keyed-list item, floor on a nested
// scalar). The snapshot pins what audiences contributes so structural
// drift surfaces in PR review.
import { describe, expect, it } from "vitest";
import type { ApiRef, ExtensionPoint } from "@plugin/core";
import { createTestHost } from "@plugin/runtime";
import audiencesPlugin from "@plugin/plugin-audiences";

describe("contribution graph (audiences)", () => {
  it("matches the committed contribution-graph snapshot", async () => {
    const { host } = await createTestHost({
      plugins: [audiencesPlugin],
      layers: [
        [
          "federal",
          {
            audiences: [
              {
                id: "everyone",
                label: "Everyone",
                active: true,
                predicate: { kind: "all_students", scope: "all" },
              },
            ],
          },
        ],
      ],
    });
    const graph = {
      plugins: host.plugins.map((p) => ({
        id: p.id,
        version: p.version,
        contributes: {
          sections: Object.keys(p.contributes.sections ?? {}),
          apiRefs: (p.contributes.apiRefs ?? []).map(
            (r: ApiRef<unknown>) => r.id,
          ),
          extensionPoints: (p.contributes.extensionPoints ?? []).map(
            (ep: ExtensionPoint<unknown>) => ep.id,
          ),
          contributesTo: (p.contributes.contributesTo ?? []).map(
            (ep: ExtensionPoint<unknown>) => ep.id,
          ),
        },
        consumes: (p.consumes ?? []).map((r: ApiRef<unknown>) => r.id),
      })),
      activationOrder: host.activationOrder,
      apiRefIds: [...host.apiRegistry.ids()].sort(),
      extensionPointIds: [...host.extensionPointRegistry.ids()].sort(),
    };
    expect(graph).toMatchSnapshot();
  });
});

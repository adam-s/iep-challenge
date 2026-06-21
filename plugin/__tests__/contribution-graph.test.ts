// Phase-3 close-out snapshot: the full contribution graph across the
// two example plugins. Captures who owns what, who consumes from whom,
// and the activation order. Diffs in PR review surface any structural
// drift in the cross-plugin wiring.
import { describe, expect, it } from "vitest";
import type { ApiRef, ExtensionPoint } from "@plugin/core";
import { createTestHost } from "@plugin/runtime";
import examplePlugin from "@plugin/plugin-example";
import consumerPlugin from "@plugin/plugin-consumer";

describe("contribution graph (example + consumer)", () => {
  it("matches the committed contribution-graph snapshot", async () => {
    const { host } = await createTestHost({
      plugins: [examplePlugin, consumerPlugin],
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
        [
          "district",
          {
            gates: [{ id: "OBL-007", severity: "warn" }],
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
          permissions: p.contributes.permissions ?? [],
          auditEmitters: p.contributes.auditEmitters ?? [],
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

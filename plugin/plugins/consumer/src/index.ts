/**
 * @plugin/plugin-consumer — the second plugin.
 *
 * Demonstrates the cross-plugin contract:
 *   - Imports gatesApiRef from @plugin/plugin-example/apiRefs
 *     (the boundary rule's named-exception import)
 *   - Imports gateRenderersExtensionPoint from
 *     @plugin/plugin-example/extensionPoints (same exception)
 *   - Declares consumes:[gatesApiRef] → activates AFTER plugin-example
 *   - Declares contributesTo:[gateRenderersExtensionPoint] → contributes
 *     a renderer BEFORE plugin-example consumes the point
 *   - Calls ctx.api.get(gatesApiRef) in activate() — proves wired
 */
import { definePlugin } from "@plugin/core";
import { gatesApiRef } from "@plugin/plugin-example/apiRefs";
import { gateRenderersExtensionPoint } from "@plugin/plugin-example/extensionPoints";

/** Stored at module scope so the test can inspect what was observed. */
export const observed: {
  knownGateIds: readonly string[];
  firstSeverity: string | null;
} = {
  knownGateIds: [],
  firstSeverity: null,
};

export default definePlugin({
  id: "consumer",
  version: "1.0.0",
  contributes: {
    contributesTo: [gateRenderersExtensionPoint],
  },
  consumes: [gatesApiRef],
  activate(ctx) {
    // 1. Consume the upstream ApiRef.
    const gatesApi = ctx.api.get(gatesApiRef);
    const ids = gatesApi.listIds();
    observed.knownGateIds = ids;
    if (ids.length > 0) {
      observed.firstSeverity = gatesApi.eval(ids[0] ?? "");
    }

    // 2. Contribute a renderer to plugin-example's extension point.
    ctx.extensionPoints.contribute(gateRenderersExtensionPoint, {
      kind: "consumer-renderer",
      render: (gate) => `[consumer] ${gate.id}: ${gate.severity}`,
    });

    ctx.logger.info(
      `consumer: saw ${String(ids.length)} gates, contributed 1 renderer`,
    );
  },
});

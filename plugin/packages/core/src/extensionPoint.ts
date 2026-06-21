/**
 * createExtensionPoint — typed contribution-slot factory.
 *
 * The asymmetric counterpart to ApiRef (design doc §13):
 *   - ApiRef: services flow IN to consumers (one provider, many consumers).
 *   - ExtensionPoint: contributions flow OUT to providers (many
 *     contributors, one owner consuming the aggregated set).
 *
 * The owning plugin declares the point in its manifest's
 * `contributes.extensionPoints`. Other plugins contribute via their
 * manifest's `contributes.contributesTo`. At activation time, the
 * owning plugin calls `ctx.extensionPoints.consume(point)` to receive
 * every contribution as an ordered array.
 *
 * Topology contract — IMPORTANT:
 *
 *   The host's topological sort orders by `consumes` edges
 *   ONLY. `contributesTo` does NOT create an ordering edge —
 *   that would form cycles when a plugin both `consumes` from
 *   another plugin AND `contributesTo` one of its extension
 *   points (the plugin-consumer ↔ plugin-example pattern is
 *   the canonical example).
 *
 *   What this means in practice: an owner's `activate()`
 *   calling `ctx.extensionPoints.consume(point)` may see a
 *   PARTIAL contribution set (only contributors whose
 *   activate() already ran). Order between contributor and
 *   owner is unspecified — IDs that happen to sort with
 *   contributor-first will work; the opposite sort produces
 *   an empty set.
 *
 *   The COMPLETE set is always available POST-activation via
 *   `host.extensionPointRegistry.consume(point)`. Owners that
 *   need the full set should:
 *     (a) defer the consume to a post-activation moment (e.g.
 *         the first server-action invocation that needs it),
 *         OR
 *     (b) read directly from `host.extensionPointRegistry` in
 *         host-level glue code outside any plugin's activate().
 *
 * @example
 *   // Owner plugin (meetings) declares the slot:
 *   export const documentProviderPoint =
 *     createExtensionPoint<DocumentProvider>({
 *       id: "meetings.documentProvider",
 *     });
 *
 *   // Contributor plugin (pwn) fills it during activate():
 *   activate(ctx) {
 *     ctx.extensionPoints.contribute(documentProviderPoint, {
 *       kind: "prior-written-notice",
 *       generate: (m) => buildPwn(m),
 *     });
 *   }
 *
 *   // Owner DEFERS the consume until first use, not in activate:
 *   activate(ctx) {
 *     this.providers = () =>
 *       ctx.extensionPoints.consume(documentProviderPoint);
 *     // Each call returns the current (now-complete) set.
 *   }
 */
import type { ExtensionPoint } from "./types.js";

export function createExtensionPoint<T>(config: {
  id: string;
}): ExtensionPoint<T> {
  if (typeof config?.id !== "string" || config.id.length === 0) {
    throw new TypeError(
      "createExtensionPoint: `id` is required and must be a non-empty string",
    );
  }
  return Object.freeze({ id: config.id });
}

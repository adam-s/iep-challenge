/**
 * extensionPoints.ts — the type-only seam for cross-plugin contribution.
 *
 * Sibling plugins MAY import from this file (the boundary rule's named
 * exception). Used by plugin-consumer in iteration 3.3 to register a
 * gate renderer.
 */
import { createExtensionPoint } from "@plugin/core";

/** Renderer contributed by other plugins for a gate's UI. */
export interface GateRenderer {
  /** The kind name (used to dispatch). */
  kind: string;
  /** Render hook the host calls with the gate data. */
  render(gate: { id: string; severity: string }): string;
}

export const gateRenderersExtensionPoint = createExtensionPoint<GateRenderer>({
  id: "plugin.example.gateRenderers",
});

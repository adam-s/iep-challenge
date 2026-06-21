/**
 * apiRefs.ts — the public type-only seam.
 *
 * Sibling plugins MAY import from this file (the boundary rule's named
 * exception). Everything else under src/ is private to this plugin.
 *
 * Activated in iteration 3.2: exampleApiRef + GatesApi interface.
 */
import { createApiRef } from "@plugin/core";

export interface GatesApi {
  /** Return the configured severity for a given gate id, or null if not found. */
  eval(gateId: string): "block" | "warn" | "off" | null;
  /** Return all configured gate ids. */
  listIds(): readonly string[];
}

export const gatesApiRef = createApiRef<GatesApi>({
  id: "plugin.example.gates",
});

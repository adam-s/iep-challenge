/**
 * apiRefs.ts — type-only seam for sibling-plugin imports.
 *
 * Other plugins MAY import from `@plugin/plugin-audiences/apiRefs`.
 * Nothing else in src/ is sibling-importable per the boundary rule.
 */
import { createApiRef } from "@plugin/core";
import type { Audience } from "./schema.js";

export interface AudiencesApi {
  /** Look up an audience by id. Returns undefined if not configured. */
  getById(id: string): Audience | undefined;
  /** Return all active audience ids. */
  listActiveIds(): readonly string[];
}

export const audiencesApiRef = createApiRef<AudiencesApi>({
  id: "plugin.audiences",
});

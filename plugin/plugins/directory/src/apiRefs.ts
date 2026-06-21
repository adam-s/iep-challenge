/**
 * apiRefs.ts — the public seam for sibling-plugin imports.
 *
 * Other plugins MAY import from `@plugin/plugin-directory/apiRefs`
 * to call `host.apiRegistry.get(directoryApiRef).list()`. Anything
 * else in src/ is private per the boundary rule.
 *
 * @plugin/service-auth's DevPersonaSwitcher is the primary consumer;
 * Tranche 4's plugin-messages will also use this when rendering the
 * thread participants list.
 */
import { createActionRef, createApiRef } from "@plugin/core";
import type { Person } from "./schema.js";

/** Re-exported from schema so sibling plugins can import the
 *  canonical persona-kind list via the sanctioned /apiRefs seam. */
export { PERSONA_KINDS } from "./schema.js";
export type { Person } from "./schema.js";

export interface DirectoryApi {
  /** All people in the directory, in declaration order.
   *  Iter 71: now returns YAML config + runtime-added persons. */
  list(): readonly Person[];
  /** Look up one person by id. */
  getById(id: string): Person | undefined;
}

export const directoryApiRef = createApiRef<DirectoryApi>({
  id: "plugin.directory",
});

/* ---------------------------------------------------------------
 * Action refs — iter 71 (admin provisioning).
 * --------------------------------------------------------------- */

export interface AddPersonInput {
  readonly id: string;
  readonly kind: Person["kind"];
  readonly displayName: string;
}
export interface AddPersonOutput {
  readonly id: string;
  readonly createdAt: string;
}

export const addPersonActionRef = createActionRef<
  AddPersonInput,
  AddPersonOutput
>({ id: "directory.addPerson" });

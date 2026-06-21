/**
 * apiRefs.ts — type-only seam for sibling-plugin imports.
 *
 * Other plugins MAY import from `@plugin/plugin-__NAME__/apiRefs`.
 * Nothing else in src/ is sibling-importable per the boundary rule.
 *
 * Placeholders (both must be rewritten when scaffolding):
 *   __NAME__   — kebab/lowercase plugin id
 *   __Name__   — PascalCase type prefix
 */
import { createApiRef } from "@plugin/core";

export interface __Name__Api {
  /** TODO: define the surface your plugin exposes to other plugins. */
  hello(): string;
}

export const __NAME__ApiRef = createApiRef<__Name__Api>({
  id: "plugin.__NAME__",
});

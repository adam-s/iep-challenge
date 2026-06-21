/**
 * extensionPoints.ts — type-only seam for sibling-plugin contributions.
 *
 * Other plugins MAY import from
 * `@plugin/plugin-__NAME__/extensionPoints`. Anything else in src/ is
 * private per the boundary rule.
 *
 * Delete this file (and the corresponding export in package.json +
 * the contribution in src/index.ts) if this plugin doesn't expose any
 * extension points.
 *
 * Placeholders (both must be rewritten when scaffolding):
 *   __NAME__   — kebab/lowercase plugin id
 *   __Name__   — PascalCase type prefix
 */
import { createExtensionPoint } from "@plugin/core";

export interface __Name__Contribution {
  /** TODO: define the shape of contributions other plugins can submit. */
  kind: string;
}

export const __NAME__ContributionsExtensionPoint =
  createExtensionPoint<__Name__Contribution>({
    id: "plugin.__NAME__.contributions",
  });

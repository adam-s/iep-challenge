/**
 * describeForm — top-level helper that produces a FormDescriptor
 * tree from a schema combinator value.
 *
 * The combinator itself memoizes its descriptor at construction time
 * (see @plugin/core/schema.ts), so this is essentially `schema.describe()`
 * wrapped at the package boundary. The wrapper exists for two reasons:
 *
 *   1. Stable import surface: consumers (admin UI, scaffolders,
 *      documentation generators) import from @plugin/ui without
 *      knowing about @plugin/core internals.
 *   2. Future extension: when we add per-call context (e.g.,
 *      "render in compact mode" or "include diagnostics"), the
 *      wrapper has a place to grow without touching @plugin/core.
 *
 * For Phase 4.1 the wrapper is a pure pass-through.
 */
import type { FormDescriptor, SchemaNode } from "@plugin/core";

export function describeForm(schema: SchemaNode): FormDescriptor {
  return schema.describe();
}

/**
 * Walk a FormDescriptor tree, calling `visit` at every node. Useful
 * for renderer infrastructure (collecting all string fields, finding
 * a node by path, etc.).
 *
 * `visit` receives the descriptor + the path of segment keys that led
 * to it. Returning `false` skips descent into children.
 */
export function walkDescriptor(
  desc: FormDescriptor,
  visit: (
    node: FormDescriptor,
    path: ReadonlyArray<string | number>,
  ) => boolean | void,
  path: ReadonlyArray<string | number> = [],
): void {
  const cont = visit(desc, path);
  if (cont === false) return;
  if (desc.fields !== undefined) {
    for (const [key, child] of Object.entries(desc.fields)) {
      walkDescriptor(child, visit, [...path, key]);
    }
  }
  if (desc.itemDescriptor !== undefined) {
    // Lists carry an itemDescriptor representing each item's shape.
    // The path uses "[]" to indicate "any index" since we're walking
    // the SHAPE, not a concrete value.
    walkDescriptor(desc.itemDescriptor, visit, [...path, "[]"]);
  }
}

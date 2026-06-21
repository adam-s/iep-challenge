/**
 * createApiRef — typed cross-plugin reference factory.
 *
 * Lifted in spirit from `@backstage/core-plugin-api.createApiRef`
 * (Apache 2.0). Our implementation is intentionally lighter: we don't
 * use a unique symbol per ref (the string id is the lookup key) and we
 * don't carry a `description` field (the type name + id is enough at
 * our scale; can revisit if introspection demands richer metadata).
 *
 * The returned ref is a frozen `{ id: string }` value with a phantom
 * `T` type parameter. At call sites, the TypeScript compiler infers
 * the implementation type from the ref — that's the load-bearing trick
 * that makes `registry.get(ref)` correctly typed without a generic
 * argument at every call site.
 *
 * Naming convention: `plugin.<pluginId>.<service>` per the Backstage
 * convention adopted in
 * temp/backstage-feature-evaluation.md (frontend Utility APIs section).
 * The host doesn't enforce the convention; it's a grep-friendliness aid.
 *
 * @example
 *   import type { GatesApi } from "./api.js";
 *   export const gatesApiRef = createApiRef<GatesApi>({
 *     id: "plugin.gates",
 *   });
 */
import type { ApiRef } from "./types.js";

export function createApiRef<T>(config: { id: string }): ApiRef<T> {
  if (typeof config?.id !== "string" || config.id.length === 0) {
    throw new TypeError(
      "createApiRef: `id` is required and must be a non-empty string",
    );
  }
  return Object.freeze({ id: config.id });
}

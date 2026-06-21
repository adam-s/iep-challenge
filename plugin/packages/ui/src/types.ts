/**
 * Local re-exports of types that @plugin/ui consumes. Keeps the public
 * import surface stable as @plugin/core internals shift.
 */
export type { Path, FormDescriptor } from "@plugin/core";

/** Mirrors @plugin/runtime's ProvenanceMap without creating a hard dep. */
export type ProvenanceMap = ReadonlyMap<string, string>;

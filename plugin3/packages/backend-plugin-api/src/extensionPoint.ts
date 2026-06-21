/**
 * Backend extension points — the seam by which a *module* augments a
 * *plugin*. The plugin owns the point (defines its contract) and reads
 * the accumulated implementation during its own init; modules register
 * against it. Contrast with frontend extension inputs (a data tree):
 * a backend extension point is a single mutable contract object the
 * plugin hands out for modules to call into.
 */
const EXTENSION_POINT = "@keystone/ExtensionPoint";

export interface ExtensionPoint<T> {
  readonly $$type: typeof EXTENSION_POINT;
  readonly id: string;
  /** phantom — the extension-point contract */
  readonly T: T;
}

export type AnyExtensionPoint = ExtensionPoint<unknown>;

export function createExtensionPoint<T>(opts: { readonly id: string }): ExtensionPoint<T> {
  if (typeof opts?.id !== "string" || opts.id.length === 0) {
    throw new TypeError("createExtensionPoint: `id` is required and must be a non-empty string");
  }
  return Object.freeze({
    $$type: EXTENSION_POINT,
    id: opts.id,
    get T(): T {
      throw new Error("ExtensionPoint.T is a phantom type and must not be read at runtime");
    },
  });
}

export function isExtensionPoint(value: unknown): value is AnyExtensionPoint {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { $$type?: unknown }).$$type === EXTENSION_POINT
  );
}

/**
 * Host-agnostic 404 helper. Plugins call this to indicate "no
 * matching resource"; the host's catch-all converts to the
 * host's idiomatic 404 (Next's `notFound()`, a Vite SSR 404
 * boundary, etc.).
 *
 * Today the Next host catches this thrown error and calls Next's
 * `notFound()` in the catch-all's outer scope. Plugins never
 * import `next/navigation` directly — the seam stays here.
 */
const NOT_FOUND_TAG = "@plugin/runtime#NotFound" as const;

export class NotFoundError extends Error {
  readonly tag: typeof NOT_FOUND_TAG = NOT_FOUND_TAG;
  constructor(message = "Not found") {
    super(message);
    this.name = "NotFoundError";
  }
}

/**
 * Throws a `NotFoundError`. Plugin pages call this to signal a
 * missing resource; the catch-all converts to the host's 404
 * (Next: `notFound()`).
 */
export function notFound(message?: string): never {
  throw new NotFoundError(message);
}

/**
 * True when the value is a NotFoundError thrown by `notFound()`.
 * The catch-all uses this to translate to Next's notFound().
 */
export function isNotFoundError(err: unknown): err is NotFoundError {
  return (
    err instanceof Error &&
    (err as { tag?: string }).tag === NOT_FOUND_TAG
  );
}

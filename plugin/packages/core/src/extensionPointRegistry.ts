/**
 * ExtensionPointRegistry — runtime store for extension-point
 * contributions.
 *
 * Lifecycle (host orchestrates):
 *   1. Phase 1 validation: host walks every plugin manifest's
 *      `contributes.extensionPoints` and calls `declarePoint(point)`
 *      for each. Duplicate id fails Phase 1.
 *   2. Phase 2 activation: contributors call `contribute(point, item)`
 *      from within their `activate(ctx)`. Owners call `consume(point)`
 *      from theirs. Topological sort ensures contributors activate
 *      before owners — so consume() always sees every contribution.
 *
 * Contribute/consume to/from an undeclared point throws.
 *
 * Ordering: contributions are returned in insertion order. The host's
 * topological activation order makes insertion order deterministic
 * across runs.
 *
 * `consume()` returns the SAME frozen array reference until the next
 * `contribute()` to that point invalidates the cache. Avoids the
 * per-call O(n) copy that would otherwise hit on every consumer read.
 */
import type { ExtensionPoint } from "./types.js";

export class ExtensionPointRegistry {
  /** pointId → contributions[]. Map key presence means the point is declared. */
  readonly #points: Map<string, unknown[]> = new Map();
  /** Memoized frozen view of each point's contributions (invalidated on contribute). */
  readonly #frozenViews: Map<string, readonly unknown[]> = new Map();

  declarePoint<T>(point: ExtensionPoint<T>): void {
    if (this.#points.has(point.id)) {
      throw new Error(
        `ExtensionPointRegistry: extension point "${point.id}" is already declared — only one plugin may own a given point`,
      );
    }
    this.#points.set(point.id, []);
  }

  contribute<T>(point: ExtensionPoint<T>, item: T): void {
    const bucket = this.#points.get(point.id);
    if (bucket === undefined) {
      throw new Error(
        `ExtensionPointRegistry: cannot contribute to undeclared extension point "${point.id}" — ` +
          `the owning plugin must list this point in its \`contributes.extensionPoints\``,
      );
    }
    bucket.push(item);
    // Invalidate the memoized view; next consume() rebuilds.
    this.#frozenViews.delete(point.id);
  }

  /**
   * Consume the array of contributions for a declared point. Returns
   * the SAME frozen array reference across calls until the next
   * contribute() to this point. Empty array if declared but no
   * contributions yet.
   *
   * The returned array is shallowly frozen — callers cannot push/pop.
   * Items inside are aliased (mutating an item affects future
   * consumers); contributors are trusted first-party plugins per the
   * design's trust model.
   *
   * Throws if the point is undeclared.
   */
  consume<T>(point: ExtensionPoint<T>): readonly T[] {
    const cached = this.#frozenViews.get(point.id);
    if (cached !== undefined) return cached as readonly T[];

    const bucket = this.#points.get(point.id);
    if (bucket === undefined) {
      throw new Error(
        `ExtensionPointRegistry: cannot consume undeclared extension point "${point.id}" — ` +
          `the host should only call consume() on points it has declared`,
      );
    }
    const frozen = Object.freeze([...bucket]);
    this.#frozenViews.set(point.id, frozen);
    return frozen as readonly T[];
  }

  /** True iff the point has been declared. */
  has(point: { id: string }): boolean {
    return this.#points.has(point.id);
  }

  /** Number of contributions to a declared point. Throws if undeclared. */
  size(point: { id: string }): number {
    const bucket = this.#points.get(point.id);
    if (bucket === undefined) {
      throw new Error(
        `ExtensionPointRegistry: undeclared extension point "${point.id}"`,
      );
    }
    return bucket.length;
  }

  /** Read-only list of declared point ids. For admin UI / introspection. */
  ids(): readonly string[] {
    return Array.from(this.#points.keys());
  }
}

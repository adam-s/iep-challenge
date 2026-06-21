/**
 * ExtensionPointRegistry — runtime store for extension-point
 * contributions.
 *
 * Lifecycle (host orchestrates):
 *   1. Phase 1 validation: host walks every plugin manifest's
 *      `contributes.extensionPoints` and calls `declarePoint(point)`
 *      for each. Duplicate id fails Phase 1.
 *   2. Phase 2 activation: contributors call `contribute(point, item)`
 *      from within their `activate(ctx)`. Owners must NOT consume during
 *      activation: `contributesTo` deliberately creates NO ordering edge
 *      (D-0014, to avoid 2-cycles), so an owner that consumes inside its
 *      own activate() can see a PARTIAL set — only the contributors whose
 *      activate() happened to run first. Owners therefore defer consume to
 *      a post-activation lazy closure (as the document plugin does with its
 *      resolver thunks). To make that discipline enforceable rather than
 *      conventional, consume() THROWS while activation is in progress; the
 *      host brackets the activation loop with beginActivation/endActivation.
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
   
  readonly #points: Map<string, unknown[]> = new Map();

  readonly #frozenViews: Map<string, readonly unknown[]> = new Map();

  // True only while the host is running the activation loop. consume() is
  // refused during this window because the contribution set is not yet
  // complete (contributesTo creates no ordering edge — D-0014).
  #activating = false;

  beginActivation(): void {
    this.#activating = true;
  }

  endActivation(): void {
    this.#activating = false;
  }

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
    
    this.#frozenViews.delete(point.id);
  }

  consume<T>(point: ExtensionPoint<T>): readonly T[] {
    if (this.#activating) {
      throw new Error(
        `ExtensionPointRegistry: cannot consume extension point "${point.id}" during activation — ` +
          `contributesTo creates no ordering edge (D-0014), so the contribution set is incomplete here ` +
          `and you would silently get a PARTIAL set. Defer the consume to a post-activation lazy closure ` +
          `(e.g. api.setResolver(() => ctx.extensionPoints.consume(point))), as the document plugin does.`,
      );
    }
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

  has(point: { id: string }): boolean {
    return this.#points.has(point.id);
  }

  size(point: { id: string }): number {
    const bucket = this.#points.get(point.id);
    if (bucket === undefined) {
      throw new Error(
        `ExtensionPointRegistry: undeclared extension point "${point.id}"`,
      );
    }
    return bucket.length;
  }

  ids(): readonly string[] {
    return Array.from(this.#points.keys());
  }
}

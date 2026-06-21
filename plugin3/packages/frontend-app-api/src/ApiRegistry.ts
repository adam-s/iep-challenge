/**
 * Resolves the utility-API dependency graph into an ApiHolder.
 *
 * Each api extension contributes an `ApiFactory` (api ref + declared
 * deps + a factory function). The registry instantiates lazily and
 * memoized: the first `get(ref)` resolves that api's deps (recursively),
 * calls its factory once, and caches the impl. A dependency cycle is a
 * boot error, not a stack overflow.
 */
import type { AnyApiFactory, ApiHolder, ApiRef } from "@keystone/frontend-plugin-api";

export class ApiRegistry implements ApiHolder {
  readonly #factories = new Map<string, AnyApiFactory>();
  readonly #instances = new Map<string, unknown>();
  readonly #resolving = new Set<string>();

  /** Register a factory. Later registrations override earlier (last wins). */
  register(factory: AnyApiFactory): void {
    this.#factories.set(factory.api.id, factory);
  }

  /** Directly seed an already-built implementation (framework APIs). */
  set<T>(ref: ApiRef<T>, impl: T): void {
    this.#instances.set(ref.id, impl);
  }

  has(ref: ApiRef<unknown>): boolean {
    return this.#instances.has(ref.id) || this.#factories.has(ref.id);
  }

  get<T>(ref: ApiRef<T>): T | undefined {
    // `.has` (not `!== undefined`) so a factory that legitimately returns
    // undefined is still memoized as resolved rather than re-run every get().
    if (this.#instances.has(ref.id)) return this.#instances.get(ref.id) as T;

    const factory = this.#factories.get(ref.id);
    if (factory === undefined) return undefined;

    if (this.#resolving.has(ref.id)) {
      throw new Error(
        `ApiRegistry: dependency cycle detected while resolving "${ref.id}" ` +
          `(chain: ${[...this.#resolving].join(" -> ")} -> ${ref.id})`,
      );
    }
    this.#resolving.add(ref.id);
    try {
      const deps: Record<string, unknown> = {};
      for (const [depName, depRef] of Object.entries(factory.deps)) {
        const depImpl = this.get(depRef as ApiRef<unknown>);
        if (depImpl === undefined) {
          throw new Error(
            `ApiRegistry: api "${ref.id}" depends on "${(depRef as ApiRef<unknown>).id}", ` +
              `which has no registered factory`,
          );
        }
        deps[depName] = depImpl;
      }
      const impl = factory.factory(deps);
      this.#instances.set(ref.id, impl);
      return impl as T;
    } finally {
      this.#resolving.delete(ref.id);
    }
  }
}

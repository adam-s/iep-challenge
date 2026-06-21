/**
 * ApiRegistry — the runtime registry for ApiRef implementations.
 *
 * One container per host instance. Plugins register implementations
 * during `activate(ctx)` via `ctx.api.register(ref, impl)`. Consumers
 * read via `ctx.api.get(ref)` (or the React hook / function-call /
 * constructor-injection patterns from design doc §13 that all reduce
 * to `registry.get(ref)`).
 *
 * Semantics (lifted from `@backstage/core-plugin-api`):
 *   - `.get(ref)`     throws on miss — loud failure for required deps;
 *                     a missing required api is a manifest/wiring bug,
 *                     not a runtime condition to handle gracefully.
 *   - `.getOptional`  returns undefined — for genuinely optional consumers.
 *   - `.register`     throws on duplicate — two plugins can't both claim
 *                     the same ApiRef.
 *
 * Why a class (not a closure-over-Map): the host wraps the registry in a
 * read-only view exposed to plugins, and `instanceof ApiRegistry` is
 * useful for the test harness.
 */
import type { ApiRef } from "./types.js";

export const TEST_API_OVERRIDE_TOKEN: unique symbol = Symbol(
  "@plugin/core test-only ApiRegistry.override token",
);
export type TestApiOverrideToken = typeof TEST_API_OVERRIDE_TOKEN;

export class ApiRegistry {
  readonly #impls: Map<string, unknown> = new Map();

  register<T>(ref: ApiRef<T>, impl: T): void {
    if (this.#impls.has(ref.id)) {
      throw new Error(
        `ApiRegistry: duplicate registration for "${ref.id}" — only one plugin may implement an ApiRef`,
      );
    }
    this.#impls.set(ref.id, impl);
  }

  get<T>(ref: ApiRef<T>): T {
    const impl = this.#impls.get(ref.id);
    if (impl === undefined) {
      throw new Error(
        `ApiRegistry: no implementation registered for "${ref.id}" — ` +
          `either a plugin failed to register it, or the consumer plugin's ` +
          `\`consumes: [${ref.id}]\` was not declared`,
      );
    }
    return impl as T;
  }

  getOptional<T>(ref: ApiRef<T>): T | undefined {
    return this.#impls.get(ref.id) as T | undefined;
  }

  has(ref: { id: string }): boolean {
    return this.#impls.has(ref.id);
  }

  ids(): readonly string[] {
    return Array.from(this.#impls.keys());
  }

  override<T>(
    token: TestApiOverrideToken,
    ref: ApiRef<T>,
    impl: T,
  ): void {
    if (token !== TEST_API_OVERRIDE_TOKEN) {
      throw new Error(
        "ApiRegistry.override is test-only; pass TEST_API_OVERRIDE_TOKEN " +
          "(exported from @plugin/core) as the first argument. Production " +
          "code should use `.register` (throws on duplicate) and never " +
          "reach this method.",
      );
    }
    this.#impls.set(ref.id, impl);
  }
}

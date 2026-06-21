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

/**
 * Symbol that gates the test-only override on ApiRegistry.
 *
 * Production code that imports ONLY from `@plugin/core` cannot
 * reach this — the symbol is exported but reaching it via a
 * regular import is the explicit, greppable signal "this is
 * test code." The test harness in `@plugin/runtime/createTestHost`
 * imports + uses it; production code doesn't need it.
 *
 * Without the token, the override method throws — defense
 * against a future caller picking up `.override()` thinking it
 * was a regular mutation method.
 */
export const TEST_API_OVERRIDE_TOKEN: unique symbol = Symbol(
  "@plugin/core test-only ApiRegistry.override token",
);
export type TestApiOverrideToken = typeof TEST_API_OVERRIDE_TOKEN;

export class ApiRegistry {
  readonly #impls: Map<string, unknown> = new Map();

  /**
   * Register an implementation for `ref`. Throws if an implementation
   * is already registered for the same ref id.
   */
  register<T>(ref: ApiRef<T>, impl: T): void {
    if (this.#impls.has(ref.id)) {
      throw new Error(
        `ApiRegistry: duplicate registration for "${ref.id}" — only one plugin may implement an ApiRef`,
      );
    }
    this.#impls.set(ref.id, impl);
  }

  /**
   * Get the implementation for `ref`. Throws if not registered — use
   * `getOptional` for genuinely optional consumers.
   */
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

  /**
   * Get the implementation for `ref` if registered; undefined otherwise.
   * For genuinely optional consumers only.
   */
  getOptional<T>(ref: ApiRef<T>): T | undefined {
    return this.#impls.get(ref.id) as T | undefined;
  }

  /**
   * True iff an implementation has been registered for `ref`.
   * Takes just the `{ id }` because no type information is used — the
   * caller's typed ref still works (structural compatibility).
   */
  has(ref: { id: string }): boolean {
    return this.#impls.has(ref.id);
  }

  /**
   * Read-only list of registered ApiRef ids. For introspection by the
   * admin UI and the test harness.
   */
  ids(): readonly string[] {
    return Array.from(this.#impls.keys());
  }

  /**
   * Replace the registered impl for `ref`, regardless of whether
   * one was already registered. TEST HARNESS USE ONLY.
   *
   * Gated by a token (TEST_API_OVERRIDE_TOKEN) so production
   * code cannot call this method by accident. Calls without the
   * token throw — protecting the single-owner invariant from
   * future drift.
   */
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

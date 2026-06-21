/**
 * Test-only entry point for `@plugin/core`.
 *
 * Imports from `@plugin/core/testing` are an explicit, greppable
 * signal that the consumer is test harness code, not production.
 * The main `@plugin/core` barrel (./index.ts) intentionally does
 * NOT re-export anything from this file — production callers
 * cannot reach these symbols through the public surface.
 *
 * External review #3 P2/P3 #5: previously TEST_API_OVERRIDE_TOKEN
 * was re-exported from the main `@plugin/core` index, defeating
 * the gate (any production code that imported it could call
 * ApiRegistry.override()). Moved here so production builds that
 * import only `@plugin/core` cannot reach the token.
 */
export { TEST_API_OVERRIDE_TOKEN } from "./apiRegistry.js";
export type { TestApiOverrideToken } from "./apiRegistry.js";

/**
 * createTestHost — the test harness.
 *
 * Per playbook iteration 2.8: builds a host from an InMemorySource
 * seeded by `layers`, activates the plugin set, and returns
 * everything a test needs: host, resolver, mutator, source. Optional
 * `apis` overrides let tests stub specific ApiRef implementations
 * without writing fake plugins.
 *
 * The same pattern as Backstage's `createTestHost`
 * (@backstage/frontend-test-utils) and Grafana's `mockApis` — lifted
 * in spirit to TypeScript-only, Vitest-friendly form.
 *
 * @example
 *   const { resolver, mutator } = await createTestHost({
 *     plugins: [gatesPlugin],
 *     layers: [
 *       ["federal", { gates: [{ id: "OBL-007", severity: "block" }] }],
 *     ],
 *   });
 *   const result = await mutator.preview([
 *     { op: "set", layer: "federal", path: ["gates", 0, "severity"], value: "warn" },
 *   ]);
 *   expect(result.merged.value).toEqual({...});
 */
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { type ApiRef, type Plugin } from "@plugin/core";
// External review #3 P2/P3 #5: TEST_API_OVERRIDE_TOKEN lives behind
// `@plugin/core/testing` so production callers importing from the
// public barrel cannot reach it. createTestHost is test harness
// code, so importing from the testing subpath is the correct path.
import { TEST_API_OVERRIDE_TOKEN } from "@plugin/core/testing";
import { activate, type HostInstance } from "./activate.js";
import { createHost } from "./createHost.js";
import { InMemorySource } from "./inMemorySource.js";
import { Mutator } from "./mutator.js";
import type { Resolver } from "./resolver.js";

export interface CreateTestHostOptions {
  readonly plugins: readonly Plugin[];
  /** Initial layers for the InMemorySource. Order = precedence (low → high). */
  readonly layers?: ReadonlyArray<readonly [string, unknown]>;
  /**
   * ApiRef overrides. Each entry is a {ref, impl} tuple — the test
   * host registers these BEFORE activating plugins so plugin code
   * that calls ctx.api.get(ref) sees the override instead of whatever
   * the real plugin would have registered.
   *
   * Note: an overridden ApiRef is registered against the host's
   * ApiRegistry directly; the "owning" plugin's register call (if it
   * also tries to register the same ref during its activate) will
   * fail with "duplicate registration". That's a deliberate signal —
   * either drop the real registration in the test or stop overriding.
   */
  readonly apis?: ReadonlyArray<{
    readonly ref: ApiRef<unknown>;
    readonly impl: unknown;
  }>;
  /**
   * Optional dbClient override. Default: a fresh in-memory SQLite
   * (`:memory:`) wrapped in a Drizzle client. Each `createTestHost`
   * call gets its own database so tests are isolated.
   *
   * Plugins that own tables apply their schema via
   * `applySqliteSchema(ctx.db.client(), [...])` in `activate()`;
   * the in-memory db starts empty and is populated by activation.
   */
  readonly dbClient?: unknown;
}

export interface TestHost {
  readonly host: HostInstance;
  readonly resolver: Resolver;
  readonly mutator: Mutator;
  readonly source: InMemorySource;
  /**
   * The Drizzle client the test fixture activated against. Useful
   * for seeding plugin-owned tables in test setup without going
   * through the plugin's server actions (e.g., to seed
   * relationship-table rows that gate access-control predicates).
   *
   * Type-erased to `unknown`; tests cast to the specific Drizzle
   * dialect (e.g., `BetterSQLite3Database`) at the call site.
   */
  readonly dbClient: unknown;
}

export async function createTestHost(
  options: CreateTestHostOptions,
): Promise<TestHost> {
  const source = new InMemorySource(options.layers ?? []);
  const validated = createHost({
    plugins: [...options.plugins],
    source,
  });

  const dbClient =
    options.dbClient ??
    (() => {
      const sqlite = new Database(":memory:");
      sqlite.pragma("foreign_keys = ON");
      return drizzle(sqlite);
    })();

  const hostInstance = await activate(validated, { dbClient });

  // Apply API overrides via the registry's .override method (test-only
  // escape hatch on ApiRegistry — see apiRegistry.ts).
  if (options.apis !== undefined && options.apis.length > 0) {
    for (const { ref, impl } of options.apis) {
      hostInstance.apiRegistry.override(TEST_API_OVERRIDE_TOKEN, ref, impl);
    }
  }

  const mutator = new Mutator(source, validated);

  return Object.freeze({
    host: hostInstance,
    resolver: hostInstance.resolver,
    mutator,
    source,
    dbClient,
  });
}

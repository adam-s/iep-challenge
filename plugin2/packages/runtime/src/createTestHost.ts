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

import { TEST_API_OVERRIDE_TOKEN } from "@plugin/core/testing";
import { activate, type HostInstance } from "./activate.js";
import { createHost } from "./createHost.js";
import { InMemorySource } from "./inMemorySource.js";
import { Mutator } from "./mutator.js";
import type { Resolver } from "./resolver.js";

export interface CreateTestHostOptions {
  readonly plugins: readonly Plugin[];
   
  readonly layers?: ReadonlyArray<readonly [string, unknown]>;
   
  readonly apis?: ReadonlyArray<{
    readonly ref: ApiRef<unknown>;
    readonly impl: unknown;
  }>;
   
  readonly dbClient?: unknown;
}

export interface TestHost {
  readonly host: HostInstance;
  readonly resolver: Resolver;
  readonly mutator: Mutator;
  readonly source: InMemorySource;
   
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

  // Framework-level schema: the state-machine snapshot store is
  // substrate-shared. Apply it before plugin activate so plugins that
  // use stateMachines.* don't have to remember to do it themselves.
  const { applySqliteSchema } = await import("./applySqliteSchema.js");
  const { snapshotStoreTables } = await import("./snapshotStore.js");
  applySqliteSchema(
    dbClient as Parameters<typeof applySqliteSchema>[0],
    snapshotStoreTables,
  );

  const hostInstance = await activate(validated, { dbClient });

  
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

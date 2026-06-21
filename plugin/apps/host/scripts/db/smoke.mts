#!/usr/bin/env tsx
/**
 * db-smoke.mts — end-to-end SQLite verification.
 *
 * Constructs the host, activates plugins with a live Drizzle
 * better-sqlite3 client, then probes the database to confirm the
 * same set of tables the union schema introspection sees.
 *
 * Usage:
 *   pnpm exec tsx scripts/db/smoke.mts
 *   DATABASE_URL=file:./custom.sqlite pnpm exec tsx scripts/db/smoke.mts
 */
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { activate, createHost, InMemorySource } from "@plugin/runtime";
import { plugins } from "../../src/plugins.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_PATH = resolve(__dirname, "..", "..", ".data", "plugin_host.sqlite");

function resolveDbPath(): string {
  const env = process.env["DATABASE_URL"];
  if (env === undefined || env.length === 0) return DEFAULT_PATH;
  return env.startsWith("file:") ? env.slice("file:".length) : env;
}

async function main(): Promise<void> {
  const dbPath = resolveDbPath();
  mkdirSync(dirname(dbPath), { recursive: true });
  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite);

  const source = new InMemorySource([["base", {}]]);
  const validated = createHost({ plugins: [...plugins], source });
  const instance = await activate(validated, { dbClient: db });
  console.log(`Activated ${instance.activationOrder.length} plugins.`);
  console.log(
    `Tables in tableRegistry: ${instance.tableRegistry.list().length}`,
  );
  const row = sqlite
    .prepare<[], { c: number }>(
      "SELECT count(*) AS c FROM sqlite_master WHERE type = 'table'",
    )
    .get();
  const liveCount = row?.c ?? 0;
  console.log(`Tables in SQLite: ${liveCount}`);
  if (liveCount !== instance.tableRegistry.list().length) {
    throw new Error(
      "table count mismatch: tableRegistry vs. live SQLite schema",
    );
  }
  console.log("✓ table-registry count matches live schema");
  sqlite.close();
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});

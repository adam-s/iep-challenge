import type {
  ExtractTablesWithRelations,
} from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Database is the base drizzle interface that both the root client AND
// transaction objects (PgTransaction) satisfy. Query functions accept
// Database so they compose into tx blocks without the `$client`-vs-tx
// type collision (PgTransaction lacks `$client`).
export type Database = PgDatabase<
  PgQueryResultHKT,
  typeof schema,
  ExtractTablesWithRelations<typeof schema>
>;

export interface CreateClientOptions {
  // Defaults to 10 (the postgres-js default). Tests + scripts that
  // spin up many short-lived clients should pass a smaller value so
  // they don't crowd the dev server's connections off Postgres.
  // See .claude/reference/postgres-connections.md for the full story.
  max?: number;
}

export function createPostgresClient(
  databaseUrl: string,
  options: CreateClientOptions = {},
) {
  const client = postgres(databaseUrl, {
    prepare: false,
    max: options.max ?? defaultPoolSize(),
  });
  const db = drizzle(client, { schema });
  return { db, client };
}

// Test runs spin up one client per integration test file (seven files
// × default pool size 10 = up to 70 connections). With a dev server
// also running, that crowds Postgres past `max_connections` and the
// test phase stalls on connection acquisition. Cap to a small pool
// when NODE_ENV=test so multiple test files coexist with dev servers
// without contention. Production / dev keeps the default.
function defaultPoolSize(): number {
  return process.env.NODE_ENV === "test" ? 2 : 10;
}

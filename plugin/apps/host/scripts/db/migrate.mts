#!/usr/bin/env tsx
/**
 * db-migrate.mts — run every .sql file in drizzle/migrations against
 * the SQLite database (default `.data/plugin_host.sqlite`; override
 * with DATABASE_URL).
 *
 * Idempotent: every CREATE uses IF NOT EXISTS so re-running on an
 * already-migrated DB is a no-op. A real migration ledger
 * (drizzle_migrations table tracking applied filenames) lands in a
 * follow-up; today's set is one initial migration so the ledger
 * isn't load-bearing yet.
 *
 * Usage:
 *   pnpm db:migrate
 *   DATABASE_URL=file:./custom.sqlite pnpm db:migrate
 */
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = resolve(__dirname, "..", "..", "drizzle", "migrations");

const DEFAULT_PATH = resolve(__dirname, "..", "..", ".data", "plugin_host.sqlite");

function resolveDbPath(): string {
  const env = process.env["DATABASE_URL"];
  if (env === undefined || env.length === 0) return DEFAULT_PATH;
  return env.startsWith("file:") ? env.slice("file:".length) : env;
}

function main(): void {
  const dbPath = resolveDbPath();
  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  console.log(`Connected to ${dbPath}`);

  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  if (files.length === 0) {
    console.log("No .sql files in", MIGRATIONS_DIR);
    db.close();
    return;
  }
  for (const f of files) {
    const sql = readFileSync(resolve(MIGRATIONS_DIR, f), "utf8");
    console.log(`Applying ${f} (${sql.split(/\n/).length} lines)…`);
    db.exec(sql);
  }

  const row = db
    .prepare<[], { count: number }>(
      "SELECT count(*) AS count FROM sqlite_master WHERE type = 'table'",
    )
    .get();
  console.log(`Database now has ${row?.count ?? "?"} tables.`);
  db.close();
}

try {
  main();
} catch (err) {
  console.error(err);
  process.exit(1);
}

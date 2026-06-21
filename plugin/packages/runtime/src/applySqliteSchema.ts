/**
 * Runtime helper — apply a plugin's table schema to a live
 * better-sqlite3 database. Each plugin's `activate()` calls this
 * with the tables it owns; the host doesn't need a separate
 * migration step in test contexts.
 *
 * Idempotent: every CREATE uses IF NOT EXISTS. Walks Drizzle's
 * `getTableConfig` to derive the column DDL, mirroring the standalone
 * `apps/host/scripts/db-generate-sql.mts` generator.
 *
 * Production hosts can choose to either (a) run the same helper at
 * activate-time (current default — cheap, idempotent), or
 * (b) bootstrap schema via `pnpm db:migrate` and skip the runtime
 * call. The helper is safe to re-run.
 */
import { sql } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/sqlite-core";

interface MinimalDb {
  run(query: ReturnType<typeof sql>): unknown;
}

interface MinimalColumn {
  readonly name: string;
  readonly columnType: string;
  readonly notNull: boolean;
  readonly primary: boolean;
  readonly hasDefault: boolean;
  readonly default?: unknown;
  readonly defaultFn?: unknown;
}

function defaultLiteral(col: MinimalColumn): string | null {
  if (!col.hasDefault) return null;
  if (typeof col.defaultFn === "function") return null;
  const value = col.default;
  if (value === undefined) return null;
  if (value === null) return "NULL";
  if (typeof value === "string") return `'${value.replace(/'/g, "''")}'`;
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "number") return String(value);
  if (typeof value === "object") {
    return `'${JSON.stringify(value).replace(/'/g, "''")}'`;
  }
  return null;
}

function sqliteTypeFor(columnType: string): string {
  switch (columnType) {
    case "SQLiteText":
    case "SQLiteTextJson":
      return "text";
    case "SQLiteInteger":
    case "SQLiteBoolean":
      return "integer";
    case "SQLiteReal":
      return "real";
    case "SQLiteBlob":
      return "blob";
    default:
      throw new Error(
        `applySqliteSchema: unsupported column type "${columnType}"`,
      );
  }
}

function buildCreateTableSql(table: unknown): string {
  const config = getTableConfig(table as never);
  const cols: string[] = config.columns.map((c) => {
    const col = c as unknown as MinimalColumn;
    const parts = [`  "${col.name}" ${sqliteTypeFor(col.columnType)}`];
    if (col.primary) parts.push("PRIMARY KEY");
    if (col.notNull) parts.push("NOT NULL");
    const lit = defaultLiteral(col);
    if (lit !== null) parts.push(`DEFAULT ${lit}`);
    return parts.join(" ");
  });
  for (const pk of config.primaryKeys ?? []) {
    const pkCols = (pk as { columns: { name: string }[] }).columns
      .map((c) => `"${c.name}"`)
      .join(", ");
    cols.push(`  PRIMARY KEY (${pkCols})`);
  }
  return `CREATE TABLE IF NOT EXISTS "${config.name}" (\n${cols.join(
    ",\n",
  )}\n);`;
}

/**
 * Apply CREATE TABLE IF NOT EXISTS for every table in `tables`. The
 * `db` argument must be a Drizzle sqlite-flavored client (the test
 * harness in `createTestHost`, or the production client built in
 * `apps/host/src/boot.ts`).
 */
export function applySqliteSchema(
  db: MinimalDb,
  tables: ReadonlyArray<unknown>,
): void {
  for (const table of tables) {
    db.run(sql.raw(buildCreateTableSql(table)));
  }
}

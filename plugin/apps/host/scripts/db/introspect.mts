#!/usr/bin/env tsx
/**
 * db-introspect.mts — introspect the union table schema and dump
 * a structural summary. Runs against the same union schema the
 * Drizzle migration generator would consume, but bypasses
 * drizzle-kit's CJS-only loader (which doesn't follow our
 * nodenext .js extensions per D-0006).
 *
 * The output is the source-of-truth list of (sql_name, columns)
 * the future hand-written initial migration will mirror. Today
 * runs purely as a verification — confirms every plugin's tables
 * load + introspect without a real Postgres connection.
 *
 * Usage:
 *   pnpm exec tsx scripts/db/introspect.mts
 */
import { getTableConfig } from "drizzle-orm/sqlite-core";
import * as schema from "../../drizzle/schema.js";

for (const [exportName, value] of Object.entries(schema)) {
  // Drizzle tables are objects with a Symbol-keyed table identity;
  // getTableConfig narrows them and gives us the column metadata.
  try {
    const config = getTableConfig(value as never);
    console.log(`\n[${exportName}] → ${config.name}`);
    for (const col of config.columns) {
      const flags = [
        col.notNull ? "not null" : null,
        col.primary ? "primary key" : null,
        col.hasDefault ? "has default" : null,
      ]
        .filter((s): s is string => s !== null)
        .join(", ");
      console.log(
        `  ${col.name.padEnd(28)} ${col.columnType.padEnd(20)} ${flags}`,
      );
    }
  } catch (err) {
    console.log(
      `[${exportName}] → not a Drizzle table; skipping (${err instanceof Error ? err.message : String(err)})`,
    );
  }
}

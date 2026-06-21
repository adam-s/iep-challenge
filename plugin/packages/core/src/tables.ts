/**
 * Drizzle table contributions.
 *
 * A plugin owns one or more Drizzle table schemas (declared via
 * `pgTable(...)` / `sqliteTable(...)` etc.). The host composes every
 * plugin's `contributes.tables` into a single union schema that
 * Drizzle's migration tooling and the `db` service consume.
 *
 * Phase 7.2 lands the CONTRACT and composition logic. Live database
 * binding + migrations execute in Phase 7.3 (plugin-scoped db proxy)
 * and Phase 8 (Postgres in the host).
 *
 * Naming rule: every contributed table's `name` (`tableName` symbol
 * on the Drizzle object) must be globally unique across all
 * installed plugins. `createHost` validates this at Phase 1.
 */

/**
 * Symbol Drizzle uses internally to expose a table's SQL name. We
 * import via the symbol rather than `Table.name` because Drizzle's
 * public types don't expose it on the readable surface in current
 * versions.
 */
import {
  getTableName,
  type Table,
} from "drizzle-orm";

/**
 * A plugin's contributed table map. Keys are plugin-local logical
 * names (used to discriminate within the plugin's own code). Values
 * are Drizzle Table instances.
 */
export type TableContribution = Table;
export type TableMap = Readonly<Record<string, TableContribution>>;

/**
 * Read the SQL table name from a contributed Drizzle table. Wraps
 * `getTableName` so consumers don't need a direct drizzle-orm import.
 */
export function tableSqlName(t: TableContribution): string {
  return getTableName(t);
}

/**
 * Discriminator: is `v` a Drizzle table value? Lightweight runtime
 * check used by createHost when walking contributes.tables.
 */
export function isTableContribution(v: unknown): v is TableContribution {
  if (v === null || typeof v !== "object") return false;
  try {
    getTableName(v as Table);
    return true;
  } catch {
    return false;
  }
}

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

import {
  getTableName,
  type Table,
} from "drizzle-orm";

export type TableContribution = Table;
export type TableMap = Readonly<Record<string, TableContribution>>;

export function tableSqlName(t: TableContribution): string {
  return getTableName(t);
}

export function isTableContribution(v: unknown): v is TableContribution {
  if (v === null || typeof v !== "object") return false;
  try {
    getTableName(v as Table);
    return true;
  } catch {
    return false;
  }
}

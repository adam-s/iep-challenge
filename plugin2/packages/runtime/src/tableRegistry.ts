/**
 * TableRegistry — host-owned union schema across plugin-contributed
 * Drizzle tables.
 *
 * Per design doc Section 1: the host composes every plugin's
 * `contributes.tables` into one schema that the Drizzle client uses
 * for queries + migrations. Each entry records which plugin owns
 * the table; the plugin-scoped db proxy (Phase 7.3) uses this
 * mapping to refuse cross-plugin queries.
 *
 * Phase 7.2 stops at the composition contract. Phase 7.3 wraps the
 * registry in a Drizzle client; Phase 8 binds to live Postgres.
 */
import { tableSqlName, type TableContribution } from "@plugin/core";

export interface TableEntry {
  readonly pluginId: string;
   
  readonly localName: string;
   
  readonly sqlName: string;
  readonly table: TableContribution;
}

export class TableRegistry {
   
  readonly #bySqlName = new Map<string, TableEntry>();
   
  readonly #byPlugin = new Map<string, TableEntry[]>();

  register(
    pluginId: string,
    localName: string,
    table: TableContribution,
  ): void {
    const sqlName = tableSqlName(table);
    if (this.#bySqlName.has(sqlName)) {
      throw new Error(
        `TableRegistry: duplicate SQL name "${sqlName}" — createHost should have rejected this`,
      );
    }
    const entry: TableEntry = { pluginId, localName, sqlName, table };
    this.#bySqlName.set(sqlName, entry);
    const bucket = this.#byPlugin.get(pluginId);
    if (bucket === undefined) {
      this.#byPlugin.set(pluginId, [entry]);
    } else {
      bucket.push(entry);
    }
  }

  has(sqlName: string): boolean {
    return this.#bySqlName.has(sqlName);
  }

  get(sqlName: string): TableEntry | undefined {
    return this.#bySqlName.get(sqlName);
  }

  list(): readonly TableEntry[] {
    return [...this.#bySqlName.values()];
  }

  forPlugin(pluginId: string): readonly TableEntry[] {
    return [...(this.#byPlugin.get(pluginId) ?? [])];
  }

  sqlNames(): readonly string[] {
    return [...this.#bySqlName.keys()];
  }

  unionSchema(): Readonly<Record<string, TableContribution>> {
    const out: Record<string, TableContribution> = {};
    for (const entry of this.#bySqlName.values()) {
      out[entry.sqlName] = entry.table;
    }
    return Object.freeze(out);
  }
}

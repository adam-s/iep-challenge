// Substrate-backed snapshot store for state-machine actors.
//
// One polymorphic table holds every plugin's machine snapshots keyed
// by (machineId, instanceId). Each plugin gets a SnapshotStore
// scoped to its machineId via snapshotStoreFor(db, machineId); the
// returned store implements the SnapshotStore interface that
// stateMachines.createOrRestore + sendAndPersist consume.

import { and, eq } from "drizzle-orm";
import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type { SnapshotStore, TableContribution } from "@plugin/core";

export const stateMachineSnapshots = sqliteTable(
  "state_machine_snapshots",
  {
    machineId: text("machine_id").notNull(),
    instanceId: text("instance_id").notNull(),
    // The xstate-persisted snapshot blob (getPersistedSnapshot output).
    // Stored as JSON; the framework reads/writes it opaquely.
    snapshot: text("snapshot", { mode: "json" }).$type<unknown>().notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => ({
    byKey: index("idx_state_machine_snapshots_by_key").on(
      t.machineId,
      t.instanceId,
    ),
  }),
);

export const snapshotStoreTables = [stateMachineSnapshots] as const;

export const snapshotStoreTableContribution: Readonly<
  Record<string, TableContribution>
> = {
  stateMachineSnapshots:
    stateMachineSnapshots as unknown as TableContribution,
};

export function snapshotStoreFor(
  db: BetterSQLite3Database,
  machineId: string,
): SnapshotStore {
  return {
    get(instanceId: string): unknown {
      const rows = db
        .select()
        .from(stateMachineSnapshots)
        .where(
          and(
            eq(stateMachineSnapshots.machineId, machineId),
            eq(stateMachineSnapshots.instanceId, instanceId),
          ),
        )
        .all();
      return rows[0]?.snapshot;
    },
    set(instanceId: string, snapshot: unknown): void {
      const now = new Date().toISOString();
      // Upsert keyed on (machineId, instanceId). The combined index
      // serves the WHERE clause; the unique constraint is enforced
      // by an explicit DELETE+INSERT here because better-sqlite3 +
      // drizzle requires the composite key to exist as a UNIQUE
      // constraint for ON CONFLICT to bind, and we haven't declared
      // one (would need a migration). Two writes inside a single
      // operation is acceptable for snapshot persistence; the table
      // is per-instance, low cardinality, low write rate.
      db.delete(stateMachineSnapshots)
        .where(
          and(
            eq(stateMachineSnapshots.machineId, machineId),
            eq(stateMachineSnapshots.instanceId, instanceId),
          ),
        )
        .run();
      db.insert(stateMachineSnapshots)
        .values({
          machineId,
          instanceId,
          snapshot: snapshot as Record<string, unknown>,
          updatedAt: now,
        })
        .run();
    },
  };
}

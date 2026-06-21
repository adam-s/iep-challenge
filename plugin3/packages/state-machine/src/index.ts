/**
 * @keystone/state-machine — the state-machine seam.
 *
 * `defineFlow` is a thin marker over an xstate machine (a home for future
 * metadata + the naming convention). `FlowStore` persists machine snapshots
 * in a single Drizzle/SQLite table keyed by (machineId, key) and gives a
 * plugin the load → send → persist cycle without each one re-rolling it.
 *
 * Snapshots are xstate's own persisted form (`getPersistedSnapshot()` /
 * `createActor(machine, { snapshot })`), so resuming is exact.
 */
import { createActor, type AnyStateMachine, type Snapshot } from "xstate";
import { sql } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

type Db = BetterSQLite3Database<Record<string, never>>;

/** Identity marker for a flow (room for metadata/version later). */
export function defineFlow<M extends AnyStateMachine>(machine: M): M {
  return machine;
}

export interface SendResult {
  /** The resulting top-level state value. */
  readonly state: string;
  /** Whether the event actually changed the state value. */
  readonly changed: boolean;
}

export class FlowStore {
  readonly #db: Db;
  constructor(db: Db) {
    this.#db = db;
    this.#db.run(
      sql`CREATE TABLE IF NOT EXISTS machine_snapshots (
        machine_id TEXT NOT NULL,
        key TEXT NOT NULL,
        snapshot TEXT NOT NULL,
        PRIMARY KEY (machine_id, key)
      )`,
    );
  }

  #load(machineId: string, key: string): unknown | undefined {
    const row = this.#db.get<{ snapshot: string }>(
      sql`SELECT snapshot FROM machine_snapshots WHERE machine_id = ${machineId} AND key = ${key}`,
    );
    return row === undefined ? undefined : JSON.parse(row.snapshot);
  }

  #save(machineId: string, key: string, snapshot: unknown): void {
    this.#db.run(
      sql`INSERT OR REPLACE INTO machine_snapshots (machine_id, key, snapshot)
          VALUES (${machineId}, ${key}, ${JSON.stringify(snapshot)})`,
    );
  }

  #actor(machine: AnyStateMachine, key: string) {
    const persisted = this.#load(machine.id, key);
    return createActor(
      machine,
      persisted !== undefined ? { snapshot: persisted as Snapshot<unknown> } : undefined,
    ).start();
  }

  /** Current top-level state value for (machine, key); the machine's initial state if none stored. */
  state(machine: AnyStateMachine, key: string): string {
    const actor = this.#actor(machine, key);
    const value = String(actor.getSnapshot().value);
    actor.stop();
    return value;
  }

  /** Send an event; persists the new snapshot. Returns the new state + whether it changed. */
  send(machine: AnyStateMachine, key: string, event: { type: string } & Record<string, unknown>): SendResult {
    const actor = this.#actor(machine, key);
    const before = String(actor.getSnapshot().value);
    actor.send(event);
    const after = String(actor.getSnapshot().value);
    this.#save(machine.id, key, actor.getPersistedSnapshot());
    actor.stop();
    return { state: after, changed: before !== after };
  }

  /**
   * PARK a flow at a state — write a snapshot AS IF the machine had advanced
   * there, so later `send`s transition from it. This is the seed-system seam:
   * a scenario that sets a workflow row's `state` must park the machine too,
   * or the first live event replays from `initial` and silently no-ops
   * (row/machine divergence). Takes the machine ID (not the machine object)
   * so seeds can park flows whose machines live in backend packages; the
   * state value is NOT validated against the machine — an invalid value
   * surfaces as a CONFLICT on the first live send, exactly like any other
   * state that event doesn't apply to. Flat (non-nested) machines only.
   */
  park(machineId: string, key: string, stateValue: string): void {
    // xstate v5's persisted form for a flat machine, handcrafted (probe-verified
    // restorable). LIMITATION: parked snapshots resume with EMPTY context —
    // several flows DO declare context (consent grantedAt, pwn sentAt, …), but
    // no router reads machine context back (timing/actors live on the workflow
    // row + the audit log; that invariant is what makes park safe). If a flow
    // ever derives behavior from context, parking it mid-lifecycle is wrong.
    this.#save(machineId, key, { status: "active", value: stateValue, historyValue: {}, context: {}, children: {} });
  }
}

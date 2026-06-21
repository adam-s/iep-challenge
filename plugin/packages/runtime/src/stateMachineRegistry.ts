/**
 * StateMachineRegistry — runtime home for plugin-contributed xstate
 * state machines. The host populates it at boot from each plugin's
 * `contributes.stateMachines`. Callers create + advance actors via
 * the qualified name `${pluginId}.${name}`.
 *
 * The registry stores the immutable SPEC (xstate machine + local
 * name). Actor instances — the runtime, stateful, advanceable
 * carriers — are returned from `create()` and owned by the caller
 * (a server action, a route handler, a test). xstate's machine is
 * a pure value; sending events through the actor advances state.
 */
import {
  isStateMachineSpec,
  type AnyActorRef,
  type AnyStateMachine,
  type EventObject,
  type SnapshotStore,
  type StateMachineContribution,
} from "@plugin/core";
import { createActor, type Snapshot } from "xstate";

export interface StateMachineEntry {
  readonly pluginId: string;
  readonly localName: string;
  readonly qualifiedName: string;
  readonly machine: AnyStateMachine;
}

export class StateMachineRegistry {
  readonly #specs = new Map<string, StateMachineEntry>();

  /**
   * Register one machine. `mapKey` is the Record key from the plugin's
   * `contributes.stateMachines` map; it's used as the local name when
   * the contribution is a bare machine (no `{ name, machine }`
   * wrapper).
   */
  register(
    pluginId: string,
    mapKey: string,
    contribution: StateMachineContribution,
  ): void {
    const isSpec = isStateMachineSpec(contribution);
    const localName = isSpec ? contribution.name : mapKey;
    const machine = isSpec ? contribution.machine : contribution;
    const qualifiedName = `${pluginId}.${localName}`;
    if (this.#specs.has(qualifiedName)) {
      throw new Error(
        `StateMachineRegistry: duplicate machine "${qualifiedName}" — within a plugin every local name must be unique`,
      );
    }
    this.#specs.set(qualifiedName, {
      pluginId,
      localName,
      qualifiedName,
      machine,
    });
  }

  has(qualifiedName: string): boolean {
    return this.#specs.has(qualifiedName);
  }

  get(qualifiedName: string): StateMachineEntry | undefined {
    return this.#specs.get(qualifiedName);
  }

  list(): readonly StateMachineEntry[] {
    return [...this.#specs.values()];
  }

  ids(): readonly string[] {
    return [...this.#specs.keys()];
  }

  /**
   * Spawn a fresh actor for the named machine and start it (so the
   * caller can immediately `send()` events). The actor is the
   * caller's to hold — every call returns a NEW actor in the
   * machine's initial state.
   *
   * Throws if the name is unknown.
   */
  create(qualifiedName: string): AnyActorRef {
    const entry = this.#specs.get(qualifiedName);
    if (entry === undefined) {
      throw new Error(
        `StateMachineRegistry.create: unknown machine "${qualifiedName}" — known: ${this.ids().join(", ") || "(none)"}`,
      );
    }
    const actor = createActor(entry.machine);
    actor.start();
    return actor;
  }

  /**
   * Send an event to an existing actor. Convenience for callers who
   * don't want to import xstate's ActorRef shape — the registry
   * already has it via the contributions.
   */
  send(actor: AnyActorRef, event: EventObject): void {
    actor.send(event);
  }

  /**
   * Create-or-restore: spawn an actor for the named machine, restoring
   * the persisted snapshot at `instanceId` if one exists. If no
   * snapshot exists (first run), creates a fresh actor in the initial
   * state. The returned actor is started.
   *
   * The companion `sendAndPersist` round-trips state through the same
   * store after each transition. Together they form the
   * caller-controlled persistence contract D-0026 settles on.
   */
  async createOrRestore(
    qualifiedName: string,
    instanceId: string,
    store: SnapshotStore,
    input?: unknown,
  ): Promise<AnyActorRef> {
    const entry = this.#specs.get(qualifiedName);
    if (entry === undefined) {
      throw new Error(
        `StateMachineRegistry.createOrRestore: unknown machine "${qualifiedName}" — known: ${this.ids().join(", ") || "(none)"}`,
      );
    }
    const snapshot = await store.get(instanceId);
    // xstate accepts the persisted snapshot back via the snapshot
    // option. We treat it as opaque (store.get returns unknown) and
    // narrow with the structural Snapshot type. A null/undefined
    // result means "no prior state" — first run.
    //
    // When no snapshot exists and `input` is provided, pass it to
    // createActor so the machine's context is hydrated from the
    // caller's domain row (e.g. requiredRoles from the meeting
    // record). On subsequent calls the snapshot carries forward
    // context-state, so `input` is ignored.
    const actor =
      snapshot !== undefined && snapshot !== null
        ? createActor(entry.machine, {
            snapshot: snapshot as Snapshot<unknown>,
          })
        : createActor(entry.machine, input === undefined ? undefined : { input });
    actor.start();
    return actor;
  }

  /**
   * Send an event to an actor, then immediately persist the new
   * snapshot to `store` keyed by `instanceId`. This is the one call
   * a server action makes per transition.
   *
   * Generic Event arg accepts the machine-specific event union (e.g.
   * ARDEvent) — xstate's EventObject is { type: string } and TS's
   * excess-property checks reject domain payload fields without the
   * generic widening.
   */
  async sendAndPersist<E extends EventObject>(
    actor: AnyActorRef,
    event: E,
    instanceId: string,
    store: SnapshotStore,
  ): Promise<void> {
    actor.send(event);
    const snapshot = actor.getPersistedSnapshot();
    await store.set(instanceId, snapshot);
  }
}

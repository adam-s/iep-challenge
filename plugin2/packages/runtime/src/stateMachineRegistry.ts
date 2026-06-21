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

  send(actor: AnyActorRef, event: EventObject): void {
    actor.send(event);
  }

  async createOrRestore(
    qualifiedName: string,
    instanceId: string,
    store: SnapshotStore,
    input?: unknown,
    options?: { readonly initialMachineState?: string },
  ): Promise<AnyActorRef> {
    const entry = this.#specs.get(qualifiedName);
    if (entry === undefined) {
      throw new Error(
        `StateMachineRegistry.createOrRestore: unknown machine "${qualifiedName}" — known: ${this.ids().join(", ") || "(none)"}`,
      );
    }
    const snapshot = await store.get(instanceId);

    // Order of precedence:
    //   1. Persisted snapshot from the store — the live source of truth.
    //   2. options.initialMachineState — fast-forward to a specific
    //      state value, used for migrating seeded docs that were
    //      written mid-cycle without a snapshot. resolveState yields
    //      a synthetic snapshot the actor can start from.
    //   3. Fresh actor with optional `input` for machine context.
    let actor: AnyActorRef;
    if (snapshot !== undefined && snapshot !== null) {
      actor = createActor(entry.machine, {
        snapshot: snapshot as Snapshot<unknown>,
        input,
      } as Parameters<typeof createActor>[1]);
    } else if (
      options?.initialMachineState !== undefined &&
      options.initialMachineState.length > 0
    ) {
      const resolved = entry.machine.resolveState({
        value: options.initialMachineState,
        context: (input ?? {}) as never,
      } as never);
      actor = createActor(entry.machine, {
        snapshot: resolved,
        input,
      } as Parameters<typeof createActor>[1]);
    } else {
      actor = createActor(
        entry.machine,
        input === undefined ? undefined : { input },
      );
    }
    actor.start();
    return actor;
  }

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

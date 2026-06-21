/**
 * Domain state machines contributed by plugins.
 *
 * Per design doc Section 1: a plugin owns the state machines for its
 * domain (eligibility, evaluation, IEP, etc.). The host gives each
 * plugin a `StateMachineHost` ApiRef other plugins use to instantiate
 * and advance machines.
 *
 * Phase 7.5 lifts xstate v5 as the engine. A plugin contributes one
 * of:
 *   - a `StateMachine` value (the result of xstate's `createMachine`)
 *   - a `StateMachineSpec` value with `name` + `machine`, when the
 *     plugin wants to expose the machine under a custom local name
 *     different from xstate's internal `machine.id`
 *
 * The host wraps each spec into an xstate Actor at `create()` time;
 * the registry's `send` and `getSnapshot` delegate to xstate directly.
 * No custom transition engine.
 */
import type { AnyStateMachine, AnyActorRef, EventObject } from "xstate";

/**
 * The plugin-author-facing spec. Either:
 *   - A bare `AnyStateMachine` — local name defaults to `machine.id`
 *   - An object with explicit `name` + `machine` — local name is
 *     decoupled from xstate's internal id
 */
export type StateMachineContribution =
  | AnyStateMachine
  | StateMachineSpec;

export interface StateMachineSpec {
  /** Local name. Qualified by host as `${pluginId}.${name}`. */
  readonly name: string;
  /** The xstate machine. */
  readonly machine: AnyStateMachine;
}

/** Re-exports so plugin authors don't need a separate xstate import for the public surface. */
export type { AnyStateMachine, AnyActorRef, EventObject };

/**
 * Convenience factory. Wraps an xstate machine in a `StateMachineSpec`
 * with the given local name. Without this, plugin authors writing
 * `contributes: { stateMachines: { foo: machine } }` get the literal
 * `machine` and the host derives the qualified name from `machine.id`
 * (or the contribution map key) — fine, but explicit is clearer.
 */
export function defineStateMachine(
  spec: StateMachineSpec,
): StateMachineSpec {
  if (typeof spec.name !== "string" || spec.name.length === 0) {
    throw new Error(`defineStateMachine: name must be a non-empty string`);
  }
  if (spec.machine === undefined || spec.machine === null) {
    throw new Error(
      `defineStateMachine("${spec.name}"): machine is required`,
    );
  }
  return spec;
}

/**
 * Type guard: did the plugin contribute a bare machine or a
 * { name, machine } spec?
 *
 * Uses hasOwnProperty (NOT `key in obj`) so an xstate machine
 * that happens to inherit something named `name` from a future
 * library upgrade doesn't accidentally classify as a spec.
 * Also checks `name` is a string + `machine` is an object — a
 * partial match (own `name` but missing `machine`) is treated
 * as a bare machine, not a malformed spec.
 */
export function isStateMachineSpec(
  contribution: StateMachineContribution,
): contribution is StateMachineSpec {
  if (typeof contribution !== "object" || contribution === null) {
    return false;
  }
  const c = contribution as unknown as Record<string, unknown>;
  return (
    Object.prototype.hasOwnProperty.call(c, "name") &&
    Object.prototype.hasOwnProperty.call(c, "machine") &&
    typeof c.name === "string" &&
    typeof c.machine === "object" &&
    c.machine !== null
  );
}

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

export type StateMachineContribution =
  | AnyStateMachine
  | StateMachineSpec;

export interface StateMachineSpec {
   
  readonly name: string;
   
  readonly machine: AnyStateMachine;
}

export type { AnyStateMachine, AnyActorRef, EventObject };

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

/**
 * Generic trajectory builder for an xstate v5 machine. Given an audit-event
 * stream and a function that maps audit events into machine events, replays
 * the machine and records each successful state transition as a TrajectoryStep.
 *
 * Pages call this once next to their existing replay() invocation so the viz
 * modal can light up the path the machine actually walked, without forcing
 * every machine's replay() function to thread trajectory bookkeeping itself.
 */

import { createActor, type AnyStateMachine } from "xstate";
import type { TrajectoryStep } from "@/components/viz/types";
import { stringifyState } from "@/lib/machines/ard-lifecycle";

interface BuildTrajectoryArgs<E> {
  machine: AnyStateMachine;
  /** Same input the page passed to the replay function. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  input: any;
  /** Audit events as the page loaded them (ordered oldest → newest). */
  events: E[];
  /**
   * Map an audit event to a machine event. Return null to skip — the audit
   * event won't appear in the trajectory.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  toMachineEvent: (e: E) => any | null;
  /** ISO timestamp accessor on the audit event row. */
  getAt: (e: E) => string;
  /** Optional actor-person accessor. */
  getActor?: (e: E) => string | undefined;
}

export function buildTrajectory<E>(args: BuildTrajectoryArgs<E>): {
  currentState: string;
  trajectory: TrajectoryStep[];
} {
  const actor = createActor(args.machine, { input: args.input });
  actor.start();
  const trajectory: TrajectoryStep[] = [];

  for (const e of args.events) {
    const machineEvent = args.toMachineEvent(e);
    if (!machineEvent) continue;
    const before = stringifyState(actor.getSnapshot().value);
    actor.send(machineEvent);
    const after = stringifyState(actor.getSnapshot().value);
    if (before === after) continue;
    trajectory.push({
      event: machineEvent.type,
      from: before,
      to: after,
      at: args.getAt(e),
      actorPersonId: args.getActor?.(e),
    });
  }

  return {
    currentState: stringifyState(actor.getSnapshot().value),
    trajectory,
  };
}

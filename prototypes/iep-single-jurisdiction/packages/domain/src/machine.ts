// Uniform interface for every state machine in `@iep/domain`. Both the
// xstate-backed ARD machine and the hand-rolled reducers (discipline,
// evaluations, pwn, transfer) implement this contract so callers
// (server actions, replay scripts, the visualization layer, the
// harness) consume any machine through the same shape.
//
// Design notes:
//
// - `Snap` is opaque from the caller's view — use `getState(snap)` to
//   read the current state label. ARD's persisted xstate snapshot is
//   `unknown`; the hand-rolled reducers expose transparent
//   `{ state, context }` objects, but readers should still go through
//   `getState` so machines remain swappable.
//
// - `next` always returns `{ ok: true, snapshot } | { ok: false, reason }`
//   so there is one calling pattern across every machine. The previous
//   variance — ARD threw, transfer returned `{ ok, next }`, evaluations
//   returned just `{ ok, to }` — is gone; adapters wrap the underlying
//   reducer to fit this shape.
//
// - `MachineDeps` is uniform: `{ clock, registry }`. Every state
//   machine is time-aware (transitions are timestamped) and
//   calendar-aware (deadlines are school-day arithmetic). Machines
//   that don't read one of the fields simply ignore it; in exchange,
//   any caller that has built the deps blob once can drive any
//   machine without per-machine wiring.
//
// - `init` and `replay` are optional. Evaluations and PWN don't have
//   a separate init step (the snapshot is hydrated directly from a
//   row). Only ARD and discipline ship a `replay` fold today — the
//   audit-event projection on top of ARD's machine (`replayARDLifecycle`)
//   stays an ARD-specific export because it maps `audit_logs` rows
//   to domain events, which is a separate concern from event folding.

import type { Clock } from "./clock";
import type { DistrictCalendarRegistry } from "./deadlines/calendar";

export type MachineResult<Snap> =
  | { ok: true; snapshot: Snap }
  | { ok: false; reason: string };

export interface MachineDeps {
  clock: Clock;
  registry: DistrictCalendarRegistry;
}

export interface Machine<Snap, Event, Init = void> {
  readonly id: string;
  readonly label: string;
  readonly stateOrder: readonly string[];
  readonly stateLabel: Readonly<Record<string, string>>;
  init?(input: Init, deps: MachineDeps): Snap;
  next(snapshot: Snap, event: Event, deps: MachineDeps): MachineResult<Snap>;
  replay?(
    initial: Snap,
    events: readonly Event[],
    deps: MachineDeps,
  ): MachineResult<Snap>;
  getState(snapshot: Snap): string;
}

/** Convenience: any-machine for generic tooling (visualizer, registry). */
export type AnyMachine = Machine<unknown, unknown, unknown>;

/**
 * Stateless transition API for the ARD lifecycle machine.
 *
 * Callers (server actions, replay scripts) follow the same pattern as the
 * rights engine: load a snapshot from the DB, compute the next snapshot
 * via a pure function, write it back. No actor instances live across
 * requests; nothing here mutates shared state.
 *
 * `nextArdSnapshot` is the workhorse. It hydrates an XState actor from
 * the persisted snapshot, fires one event, and returns the new snapshot.
 * If the machine rejects the event (no transition or guard failure), it
 * throws — the caller's try/catch maps that to a user-facing error.
 *
 * `initialArdSnapshot` produces a starting snapshot for a fresh IEP
 * version. The seed and any "create new IEP" path uses this.
 *
 * The snapshot itself is an opaque `unknown` from the caller's view —
 * XState's persisted shape is internal, and the type system doesn't
 * surface `value` / `context` on it. The helpers below cast through a
 * live actor when introspection is needed.
 */

import { createActor } from "xstate";
import {
  type ARDContext,
  type ARDEvent,
  type ARDSubtype,
  ardLifecycleMachine,
  stringifyState,
} from "./machine";

/** Re-export the event union so apps don't reach into ./machine directly. */
export type { ARDEvent, ARDSubtype } from "./machine";

/**
 * Opaque persisted-snapshot type. Treat as JSON; round-trip it through
 * the queries layer and back. Apps should never reach into its fields
 * directly — use currentStateLabel / currentContext.
 */
export type ArdSnapshot = unknown;

/**
 * Build the starting snapshot for a brand-new IEP version. `meetingId`
 * is the row this snapshot will be tied to once the seed/admin creates
 * the matching `meetings` record.
 */
export function initialArdSnapshot(input: {
  meetingId: string;
  subtype: ARDSubtype;
  participants?: ARDContext["participants"];
  requiredRoles?: ARDContext["requiredRoles"];
}): ArdSnapshot {
  const actor = createActor(ardLifecycleMachine, {
    input: {
      meetingId: input.meetingId,
      subtype: input.subtype,
      participants: input.participants,
      requiredRoles: input.requiredRoles,
    },
  });
  actor.start();
  return actor.getPersistedSnapshot();
}

/**
 * Pure transition. Hydrate from `snapshot`, send `event`, return the
 * resulting snapshot. Throws when the machine rejects the event (no
 * handler, or guard returned false). Caller decides how to surface the
 * error — for the case-app server action that's an "invalid transition"
 * form-level message.
 */
export function nextArdSnapshot(
  snapshot: ArdSnapshot,
  event: ARDEvent,
): ArdSnapshot {
  // The `snapshot` option restores actor state without re-running input.
  // Cast is required because xstate's persisted-snapshot generic isn't
  // assignable back to its restore option without the explicit shape.
  // xstate v5 ignores `input` at runtime when `snapshot` is provided, but
  // the TS types still require it (see statelyai/xstate#4915). Restate's
  // wrapper around createActor uses the same shape — pass snapshot, cast
  // the options to bypass the type check. Stately's own persistence docs
  // show the same restore pattern without input.
  const actor = createActor(ardLifecycleMachine, {
    snapshot,
  } as never);
  actor.start();
  const beforeValue = stringifyState(actor.getSnapshot().value);
  const beforeCtx = JSON.stringify(actor.getSnapshot().context);
  actor.send(event);
  const afterValue = stringifyState(actor.getSnapshot().value);
  const afterCtx = JSON.stringify(actor.getSnapshot().context);
  if (beforeValue === afterValue && beforeCtx === afterCtx) {
    throw new Error(
      `ARD machine rejected event "${event.type}" in state "${beforeValue}" — no transition fired and no context change occurred`,
    );
  }
  return actor.getPersistedSnapshot();
}

/**
 * Read the dotted leaf state name out of a persisted snapshot. Spins up
 * a transient actor to avoid coupling callers to xstate's internal
 * persisted shape.
 */
export function currentStateLabel(snapshot: ArdSnapshot): string {
  // xstate v5 ignores `input` at runtime when `snapshot` is provided, but
  // the TS types still require it (see statelyai/xstate#4915). Restate's
  // wrapper around createActor uses the same shape — pass snapshot, cast
  // the options to bypass the type check. Stately's own persistence docs
  // show the same restore pattern without input.
  const actor = createActor(ardLifecycleMachine, {
    snapshot,
  } as never);
  actor.start();
  return stringifyState(actor.getSnapshot().value);
}

/**
 * Read the ARDContext out of a persisted snapshot.
 */
export function currentContext(snapshot: ArdSnapshot): ARDContext {
  // xstate v5 ignores `input` at runtime when `snapshot` is provided, but
  // the TS types still require it (see statelyai/xstate#4915). Restate's
  // wrapper around createActor uses the same shape — pass snapshot, cast
  // the options to bypass the type check. Stately's own persistence docs
  // show the same restore pattern without input.
  const actor = createActor(ardLifecycleMachine, {
    snapshot,
  } as never);
  actor.start();
  return actor.getSnapshot().context;
}

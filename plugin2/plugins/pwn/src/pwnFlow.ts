// PWN lifecycle state machine (§300.503).
//
// Five reachable states: drafted (initial) → sent → acknowledged /
// objected / voided. `objected` is a final state but signals a
// downstream amendment-request on the parent IEP — the action
// handler wires that effect; the machine just records the response.
//
// PWN is the one workflow that lives on the @plugin/document
// substrate (the PWN document IS the artifact). The doc.state
// column stores the machine state value directly — no vocabulary
// translation. Otherwise the machine shape matches the rest of the
// suite (setup({ types }) + snake_case events + stamp actions +
// Context/Event types).

import { assign, setup } from "xstate";

export interface PwnContext {
  readonly sentAt: string | undefined;
  readonly acknowledgedAt: string | undefined;
  readonly objectedAt: string | undefined;
  readonly voidedAt: string | undefined;
}

export type PwnEvent =
  | { type: "send"; at: string }
  | { type: "acknowledge"; at: string }
  | { type: "object"; at: string }
  | { type: "void"; at: string };

const scope = setup({
  types: {
    context: {} as PwnContext,
    events: {} as PwnEvent,
    input: {} as Partial<PwnContext>,
  },
  actions: {
    stampSent: assign({
      sentAt: ({ event }) => (event.type === "send" ? event.at : undefined),
    }),
    stampAcknowledged: assign({
      acknowledgedAt: ({ event }) =>
        event.type === "acknowledge" ? event.at : undefined,
    }),
    stampObjected: assign({
      objectedAt: ({ event }) =>
        event.type === "object" ? event.at : undefined,
    }),
    stampVoided: assign({
      voidedAt: ({ event }) => (event.type === "void" ? event.at : undefined),
    }),
  },
});

/** Qualified runtime machine id — `${pluginId}.${stateMachines mapKey}`.
 * The single source of truth; importers must not re-type the literal. */
export const PWN_MACHINE_ID = "pwn.pwn";

export const pwnFlowMachine = scope.createMachine({
  id: "pwn",
  context: ({ input }) => {
    const i = (input ?? {}) as Partial<PwnContext>;
    return {
      sentAt: i.sentAt,
      acknowledgedAt: i.acknowledgedAt,
      objectedAt: i.objectedAt,
      voidedAt: i.voidedAt,
    };
  },
  initial: "drafted",
  states: {
    drafted: {
      on: {
        send: { target: "sent", actions: "stampSent" },
        void: { target: "voided", actions: "stampVoided" },
      },
    },
    sent: {
      on: {
        acknowledge: { target: "acknowledged", actions: "stampAcknowledged" },
        object: { target: "objected", actions: "stampObjected" },
        void: { target: "voided", actions: "stampVoided" },
      },
    },
    acknowledged: { type: "final" },
    objected: { type: "final" },
    voided: { type: "final" },
  },
});

export { currentStateOf } from "@plugin/runtime";

// The machine's reachable state values. Re-exported as a const tuple
// so the UI's display mapper + tests can pattern-match exhaustively.
export const PWN_STATES = [
  "drafted",
  "sent",
  "acknowledged",
  "objected",
  "voided",
] as const;
export type PwnState = (typeof PWN_STATES)[number];

/**
 * The PWN lifecycle machine (§300.503): drafted → sent → acknowledged | objected
 * | voided. `objected` is final but signals a downstream IEP amendment request
 * (that sibling effect is deferred until iep is lifted). Faithful to plugin2's
 * pwnFlow: setup({types}) + stamp actions recording the transition timestamp on
 * context. Snapshots are persisted per-pwn by the FlowStore.
 */
import { assign, setup } from "xstate";
import { defineFlow } from "@keystone/state-machine";
import { PWN_MACHINE_ID } from "@keystone/plugin-pwn-common";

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
    stampSent: assign({ sentAt: ({ event }) => (event.type === "send" ? event.at : undefined) }),
    stampAcknowledged: assign({
      acknowledgedAt: ({ event }) => (event.type === "acknowledge" ? event.at : undefined),
    }),
    stampObjected: assign({ objectedAt: ({ event }) => (event.type === "object" ? event.at : undefined) }),
    stampVoided: assign({ voidedAt: ({ event }) => (event.type === "void" ? event.at : undefined) }),
  },
});

export const pwnFlowMachine = defineFlow(
  scope.createMachine({
    id: PWN_MACHINE_ID,
    context: ({ input }) => {
      const i = (input ?? {}) as Partial<PwnContext>;
      return { sentAt: i.sentAt, acknowledgedAt: i.acknowledgedAt, objectedAt: i.objectedAt, voidedAt: i.voidedAt };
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
  }),
);

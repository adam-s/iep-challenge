/**
 * The §300.300 parent-consent machine: requested → granted | refused; granted →
 * revoked. Faithful to plugin2's consentFlow — stamp actions record when + who
 * responded; `stampRevoked` records the revocation time but PRESERVES the
 * original responder identity (the grant remains the legally-binding act).
 * Snapshots persisted per consent-workflow id by the FlowStore.
 */
import { assign, setup } from "xstate";
import { defineFlow } from "@keystone/state-machine";
import { CONSENT_MACHINE_ID } from "@keystone/plugin-consent-common";

export interface ConsentContext {
  readonly grantedAt: string | undefined;
  readonly refusedAt: string | undefined;
  readonly revokedAt: string | undefined;
  readonly responderPartyId: string | undefined;
}

export type ConsentEvent =
  | { type: "grant"; at: string; partyId: string }
  | { type: "refuse"; at: string; partyId: string }
  | { type: "revoke"; at: string; partyId: string };

const scope = setup({
  types: { context: {} as ConsentContext, events: {} as ConsentEvent },
  actions: {
    stampGranted: assign({
      grantedAt: ({ event }) => (event.type === "grant" ? event.at : undefined),
      responderPartyId: ({ event }) => (event.type === "grant" ? event.partyId : undefined),
    }),
    stampRefused: assign({
      refusedAt: ({ event }) => (event.type === "refuse" ? event.at : undefined),
      responderPartyId: ({ event }) => (event.type === "refuse" ? event.partyId : undefined),
    }),
    // Revoke records WHEN only — responderPartyId (the granter) is preserved.
    stampRevoked: assign({ revokedAt: ({ event }) => (event.type === "revoke" ? event.at : undefined) }),
  },
});

export const consentFlowMachine = defineFlow(
  scope.createMachine({
    id: CONSENT_MACHINE_ID,
    context: { grantedAt: undefined, refusedAt: undefined, revokedAt: undefined, responderPartyId: undefined },
    initial: "requested",
    states: {
      requested: {
        on: {
          grant: { target: "granted", actions: "stampGranted" },
          refuse: { target: "refused", actions: "stampRefused" },
        },
      },
      granted: { on: { revoke: { target: "revoked", actions: "stampRevoked" } } },
      refused: { type: "final" },
      revoked: { type: "final" },
    },
  }),
);

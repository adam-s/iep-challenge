// §300.300 parent consent flow.
//
// States:
//   requested (initial)  — LEA sent the consent form
//     grant   → granted
//     refuse  → refused
//
//   granted
//     revoke  → revoked   (§300.300(b)(4): consent can be revoked
//                         in writing at any time)
//
//   refused (final)       — no further action
//   revoked (final)       — services stop as of the revocation date

import { assign, setup } from "xstate";

export type ConsentPurpose =
  | "initial_evaluation"
  | "reevaluation"
  | "initial_placement"
  | "release_of_records"
  | "other";

export interface ConsentContext {
  readonly purpose: ConsentPurpose;
  readonly summary: string;
  readonly sentAt: string | undefined;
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
  types: {
    context: {} as ConsentContext,
    events: {} as ConsentEvent,
    input: {} as Partial<ConsentContext>,
  },
  actions: {
    stampGranted: assign({
      grantedAt: ({ event }) => (event.type === "grant" ? event.at : undefined),
      responderPartyId: ({ event }) =>
        event.type === "grant" ? event.partyId : undefined,
    }),
    stampRefused: assign({
      refusedAt: ({ event }) =>
        event.type === "refuse" ? event.at : undefined,
      responderPartyId: ({ event }) =>
        event.type === "refuse" ? event.partyId : undefined,
    }),
    stampRevoked: assign({
      revokedAt: ({ event }) =>
        event.type === "revoke" ? event.at : undefined,
      // Preserve the granter's responderPartyId across the revoke
      // transition — revoke records WHO revoked via revokedAt, but
      // the original responder identity remains the legally
      // load-bearing party (see §300.300(b)(4)).
      responderPartyId: ({ context }) => context.responderPartyId,
    }),
  },
});

/** Qualified runtime machine id — single source of truth for the literal. */
export const CONSENT_MACHINE_ID = "consent.consentFlow";

export const consentFlowMachine = scope.createMachine({
  id: "consentFlow",
  context: ({ input }) => {
    const i = (input ?? {}) as Partial<ConsentContext>;
    return {
      purpose: i.purpose ?? "other",
      summary: i.summary ?? "",
      sentAt: i.sentAt,
      grantedAt: i.grantedAt,
      refusedAt: i.refusedAt,
      revokedAt: i.revokedAt,
      responderPartyId: i.responderPartyId,
    };
  },
  initial: "requested",
  states: {
    requested: {
      on: {
        grant: { target: "granted", actions: "stampGranted" },
        refuse: { target: "refused", actions: "stampRefused" },
      },
    },
    granted: {
      on: { revoke: { target: "revoked", actions: "stampRevoked" } },
    },
    refused: { type: "final" },
    revoked: { type: "final" },
  },
});

export { currentStateOf } from "@plugin/runtime";

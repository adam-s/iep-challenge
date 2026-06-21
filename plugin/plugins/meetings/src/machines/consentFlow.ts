/**
 * consentFlowMachine — initial-services consent (34 CFR §300.300).
 *
 *   pending → granted (grant) | denied (deny, final)
 *   granted → revoked (revoke)
 *   revoked → granted (re-grant after revocation)
 *
 * The only IDEA consent the school cannot override through mediation
 * or due process. The actor lifecycle is independent of the parent
 * meeting's lifecycle — consent state survives meeting finalization.
 */
import { assign, setup } from "xstate";

export type ConsentFlowEvent =
  | { type: "grant"; at: string; personId: string; notes?: string }
  | { type: "deny"; at: string; personId: string; notes?: string }
  | { type: "revoke"; at: string; personId: string; reason?: string };

export interface ConsentFlowContext {
  readonly decidedAt: string | undefined;
  readonly decidedBy: string | undefined;
  readonly revokedAt: string | undefined;
  readonly revokedBy: string | undefined;
  readonly notes: string | undefined;
}

const scope = setup({
  types: {
    context: {} as ConsentFlowContext,
    events: {} as ConsentFlowEvent,
    input: {} as Partial<ConsentFlowContext>,
  },
  actions: {
    recordGrant: assign({
      decidedAt: ({ context, event }) =>
        event.type === "grant" ? event.at : context.decidedAt,
      decidedBy: ({ context, event }) =>
        event.type === "grant" ? event.personId : context.decidedBy,
      notes: ({ context, event }) =>
        event.type === "grant" && event.notes !== undefined
          ? event.notes
          : context.notes,
      revokedAt: () => undefined,
      revokedBy: () => undefined,
    }),
    recordDeny: assign({
      decidedAt: ({ context, event }) =>
        event.type === "deny" ? event.at : context.decidedAt,
      decidedBy: ({ context, event }) =>
        event.type === "deny" ? event.personId : context.decidedBy,
      notes: ({ context, event }) =>
        event.type === "deny" && event.notes !== undefined
          ? event.notes
          : context.notes,
    }),
    recordRevoke: assign({
      revokedAt: ({ context, event }) =>
        event.type === "revoke" ? event.at : context.revokedAt,
      revokedBy: ({ context, event }) =>
        event.type === "revoke" ? event.personId : context.revokedBy,
      notes: ({ context, event }) =>
        event.type === "revoke" && event.reason !== undefined
          ? event.reason
          : context.notes,
    }),
  },
});

export const consentFlowMachine = scope.createMachine({
  id: "consentFlow",
  context: ({ input }) => {
    const i = (input ?? {}) as Partial<ConsentFlowContext>;
    return {
      decidedAt: i.decidedAt,
      decidedBy: i.decidedBy,
      revokedAt: i.revokedAt,
      revokedBy: i.revokedBy,
      notes: i.notes,
    };
  },
  initial: "pending",
  states: {
    pending: {
      on: {
        grant: { target: "granted", actions: "recordGrant" },
        deny: { target: "denied", actions: "recordDeny" },
      },
    },
    granted: {
      on: {
        revoke: { target: "revoked", actions: "recordRevoke" },
      },
    },
    revoked: {
      on: {
        grant: { target: "granted", actions: "recordGrant" },
      },
    },
    denied: { type: "final" },
  },
});

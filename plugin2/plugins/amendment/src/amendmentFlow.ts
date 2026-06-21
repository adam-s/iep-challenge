// Amendment workflow — §300.324(a)(4) + §300.324(b)(1)(ii).
//
// States:
//   requested (initial)  — parent or district filed
//     respond            → under_review (case manager has read it)
//     withdraw           → withdrawn
//
//   under_review
//     consent            → applied         (no meeting required)
//     route_to_meeting   → routed_to_meeting  (team meets; ARD opens)
//     withdraw           → withdrawn
//
//   applied (final)            — change is in effect
//   routed_to_meeting (final)  — workflow ends here; the ARD takes over
//   withdrawn (final)          — no action; original IEP stands

import { assign, setup } from "xstate";

export type Initiator = "parent" | "district" | "student";

export interface AmendmentContext {
  readonly initiator: Initiator | undefined;
  readonly summary: string;
  readonly filedAt: string | undefined;
  readonly respondedAt: string | undefined;
  readonly consentedAt: string | undefined;
  readonly routedAt: string | undefined;
  readonly routedToArdWorkflowId: string | undefined;
  readonly withdrawnAt: string | undefined;
  readonly responseNote: string | undefined;
}

export type AmendmentEvent =
  | { type: "respond"; at: string }
  | { type: "consent"; at: string; note?: string }
  | {
      type: "route_to_meeting";
      at: string;
      routedToArdWorkflowId: string;
      note?: string;
    }
  | { type: "withdraw"; at: string };

const scope = setup({
  types: {
    context: {} as AmendmentContext,
    events: {} as AmendmentEvent,
    input: {} as Partial<AmendmentContext>,
  },
  actions: {
    stampResponded: assign({
      respondedAt: ({ event }) =>
        event.type === "respond" ? event.at : undefined,
    }),
    stampConsented: assign({
      consentedAt: ({ event }) =>
        event.type === "consent" ? event.at : undefined,
      responseNote: ({ event, context }) =>
        event.type === "consent" ? event.note : context.responseNote,
    }),
    stampRouted: assign({
      routedAt: ({ event }) =>
        event.type === "route_to_meeting" ? event.at : undefined,
      routedToArdWorkflowId: ({ event }) =>
        event.type === "route_to_meeting"
          ? event.routedToArdWorkflowId
          : undefined,
      responseNote: ({ event, context }) =>
        event.type === "route_to_meeting" ? event.note : context.responseNote,
    }),
    stampWithdrawn: assign({
      withdrawnAt: ({ event }) =>
        event.type === "withdraw" ? event.at : undefined,
    }),
  },
});

/** Qualified runtime machine id — single source of truth for the literal. */
export const AMENDMENT_MACHINE_ID = "amendment.amendmentFlow";

export const amendmentFlowMachine = scope.createMachine({
  id: "amendmentFlow",
  context: ({ input }) => {
    const i = (input ?? {}) as Partial<AmendmentContext>;
    return {
      initiator: i.initiator,
      summary: i.summary ?? "",
      filedAt: i.filedAt,
      respondedAt: i.respondedAt,
      consentedAt: i.consentedAt,
      routedAt: i.routedAt,
      routedToArdWorkflowId: i.routedToArdWorkflowId,
      withdrawnAt: i.withdrawnAt,
      responseNote: i.responseNote,
    };
  },
  initial: "requested",
  states: {
    requested: {
      on: {
        respond: { target: "under_review", actions: "stampResponded" },
        withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
      },
    },
    under_review: {
      on: {
        consent: { target: "applied", actions: "stampConsented" },
        route_to_meeting: {
          target: "routed_to_meeting",
          actions: "stampRouted",
        },
        withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
      },
    },
    applied: { type: "final" },
    routed_to_meeting: { type: "final" },
    withdrawn: { type: "final" },
  },
});

export { currentStateOf } from "@plugin/runtime";

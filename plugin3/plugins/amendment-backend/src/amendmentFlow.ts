/**
 * The §300.324 amendment machine: requested → under_review → applied |
 * routed_to_meeting; withdraw from requested/under_review. route_to_meeting
 * captures the ARD workflow id it handed off to. Faithful to plugin2.
 */
import { assign, setup } from "xstate";
import { defineFlow } from "@keystone/state-machine";
import { AMENDMENT_MACHINE_ID } from "@keystone/plugin-amendment-common";

export interface AmendmentContext {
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
  | { type: "route_to_meeting"; at: string; routedToArdWorkflowId: string; note?: string }
  | { type: "withdraw"; at: string };

const scope = setup({
  types: { context: {} as AmendmentContext, events: {} as AmendmentEvent },
  actions: {
    stampResponded: assign({ respondedAt: ({ event }) => (event.type === "respond" ? event.at : undefined) }),
    stampConsented: assign({
      consentedAt: ({ event }) => (event.type === "consent" ? event.at : undefined),
      responseNote: ({ event }) => (event.type === "consent" ? event.note : undefined),
    }),
    stampRouted: assign({
      routedAt: ({ event }) => (event.type === "route_to_meeting" ? event.at : undefined),
      routedToArdWorkflowId: ({ event }) => (event.type === "route_to_meeting" ? event.routedToArdWorkflowId : undefined),
      responseNote: ({ event }) => (event.type === "route_to_meeting" ? event.note : undefined),
    }),
    stampWithdrawn: assign({ withdrawnAt: ({ event }) => (event.type === "withdraw" ? event.at : undefined) }),
  },
});

export const amendmentFlowMachine = defineFlow(
  scope.createMachine({
    id: AMENDMENT_MACHINE_ID,
    context: {
      respondedAt: undefined,
      consentedAt: undefined,
      routedAt: undefined,
      routedToArdWorkflowId: undefined,
      withdrawnAt: undefined,
      responseNote: undefined,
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
          route_to_meeting: { target: "routed_to_meeting", actions: "stampRouted" },
          withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
        },
      },
      applied: { type: "final" },
      routed_to_meeting: { type: "final" },
      withdrawn: { type: "final" },
    },
  }),
);

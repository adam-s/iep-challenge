/**
 * The §300.306 eligibility machine: pending → in_meeting → eligible |
 * not_eligible; withdraw from pending/in_meeting. Stamp actions record the
 * determination (category + basis) on context; the router also mirrors them to
 * the workflow row for queryability. Faithful to plugin2's eligibilityFlow.
 */
import { assign, setup } from "xstate";
import { defineFlow } from "@keystone/state-machine";
import { ELIGIBILITY_MACHINE_ID } from "@keystone/plugin-eligibility-common";

export interface EligibilityContext {
  readonly convenedAt: string | undefined;
  readonly determinedAt: string | undefined;
  readonly category: string | undefined;
  readonly basis: string | undefined;
  readonly withdrawnAt: string | undefined;
}

export type EligibilityEvent =
  | { type: "convene"; at: string }
  | { type: "determine_eligible"; at: string; category: string; basis: string }
  | { type: "determine_not_eligible"; at: string; basis: string }
  | { type: "withdraw"; at: string };

const scope = setup({
  types: { context: {} as EligibilityContext, events: {} as EligibilityEvent },
  actions: {
    stampConvened: assign({ convenedAt: ({ event }) => (event.type === "convene" ? event.at : undefined) }),
    stampEligible: assign({
      determinedAt: ({ event }) => (event.type === "determine_eligible" ? event.at : undefined),
      category: ({ event }) => (event.type === "determine_eligible" ? event.category : undefined),
      basis: ({ event }) => (event.type === "determine_eligible" ? event.basis : undefined),
    }),
    stampNotEligible: assign({
      determinedAt: ({ event }) => (event.type === "determine_not_eligible" ? event.at : undefined),
      basis: ({ event }) => (event.type === "determine_not_eligible" ? event.basis : undefined),
    }),
    stampWithdrawn: assign({ withdrawnAt: ({ event }) => (event.type === "withdraw" ? event.at : undefined) }),
  },
});

export const eligibilityFlowMachine = defineFlow(
  scope.createMachine({
    id: ELIGIBILITY_MACHINE_ID,
    context: { convenedAt: undefined, determinedAt: undefined, category: undefined, basis: undefined, withdrawnAt: undefined },
    initial: "pending",
    states: {
      pending: {
        on: {
          convene: { target: "in_meeting", actions: "stampConvened" },
          withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
        },
      },
      in_meeting: {
        on: {
          determine_eligible: { target: "eligible", actions: "stampEligible" },
          determine_not_eligible: { target: "not_eligible", actions: "stampNotEligible" },
          withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
        },
      },
      eligible: { type: "final" },
      not_eligible: { type: "final" },
      withdrawn: { type: "final" },
    },
  }),
);

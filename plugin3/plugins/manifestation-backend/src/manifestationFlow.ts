/**
 * The §300.530(e) MDR machine: triggered → scheduled → in_review →
 * is_manifestation | not_manifestation; withdraw from any non-terminal state.
 * The determine_is_manifestation transition carries a GUARD (at least one
 * §300.530(e)(1) prong true) — a backstop to the router's pre-check. Faithful
 * to plugin2's manifestationFlow.
 */
import { assign, setup } from "xstate";
import { defineFlow } from "@keystone/state-machine";
import { MANIFESTATION_MACHINE_ID } from "@keystone/plugin-manifestation-common";

export interface ManifestationContext {
  readonly scheduledFor: string | undefined;
  readonly convenedAt: string | undefined;
  readonly determinedAt: string | undefined;
  readonly relatednessIsManifestation: boolean | undefined;
  readonly implementationFailureCausedIt: boolean | undefined;
  readonly relatednessBasis: string | undefined;
  readonly implementationBasis: string | undefined;
  readonly withdrawnAt: string | undefined;
}

export type ManifestationEvent =
  | { type: "schedule_meeting"; at: string; scheduledFor: string }
  | { type: "convene"; at: string }
  | {
      type: "determine_is_manifestation";
      at: string;
      relatednessIsManifestation: boolean;
      implementationFailureCausedIt: boolean;
      relatednessBasis: string;
      implementationBasis: string;
    }
  | { type: "determine_not_manifestation"; at: string; relatednessBasis: string; implementationBasis: string }
  | { type: "withdraw"; at: string };

const scope = setup({
  types: { context: {} as ManifestationContext, events: {} as ManifestationEvent },
  guards: {
    // §300.530(e)(1): an "is" determination needs at least one prong true.
    atLeastOneProngYes: ({ event }) =>
      event.type === "determine_is_manifestation" &&
      (event.relatednessIsManifestation || event.implementationFailureCausedIt),
  },
  actions: {
    stampScheduled: assign({
      scheduledFor: ({ event }) => (event.type === "schedule_meeting" ? event.scheduledFor : undefined),
    }),
    stampConvened: assign({ convenedAt: ({ event }) => (event.type === "convene" ? event.at : undefined) }),
    stampIsManifestation: assign({
      determinedAt: ({ event }) => (event.type === "determine_is_manifestation" ? event.at : undefined),
      relatednessIsManifestation: ({ event }) =>
        event.type === "determine_is_manifestation" ? event.relatednessIsManifestation : undefined,
      implementationFailureCausedIt: ({ event }) =>
        event.type === "determine_is_manifestation" ? event.implementationFailureCausedIt : undefined,
      relatednessBasis: ({ event }) => (event.type === "determine_is_manifestation" ? event.relatednessBasis : undefined),
      implementationBasis: ({ event }) =>
        event.type === "determine_is_manifestation" ? event.implementationBasis : undefined,
    }),
    stampNotManifestation: assign({
      determinedAt: ({ event }) => (event.type === "determine_not_manifestation" ? event.at : undefined),
      relatednessIsManifestation: () => false,
      implementationFailureCausedIt: () => false,
      relatednessBasis: ({ event }) =>
        event.type === "determine_not_manifestation" ? event.relatednessBasis : undefined,
      implementationBasis: ({ event }) =>
        event.type === "determine_not_manifestation" ? event.implementationBasis : undefined,
    }),
    stampWithdrawn: assign({ withdrawnAt: ({ event }) => (event.type === "withdraw" ? event.at : undefined) }),
  },
});

export const manifestationFlowMachine = defineFlow(
  scope.createMachine({
    id: MANIFESTATION_MACHINE_ID,
    context: {
      scheduledFor: undefined,
      convenedAt: undefined,
      determinedAt: undefined,
      relatednessIsManifestation: undefined,
      implementationFailureCausedIt: undefined,
      relatednessBasis: undefined,
      implementationBasis: undefined,
      withdrawnAt: undefined,
    },
    initial: "triggered",
    states: {
      triggered: {
        on: {
          schedule_meeting: { target: "scheduled", actions: "stampScheduled" },
          withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
        },
      },
      scheduled: {
        on: {
          convene: { target: "in_review", actions: "stampConvened" },
          withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
        },
      },
      in_review: {
        on: {
          determine_is_manifestation: {
            target: "is_manifestation",
            guard: "atLeastOneProngYes",
            actions: "stampIsManifestation",
          },
          determine_not_manifestation: { target: "not_manifestation", actions: "stampNotManifestation" },
          withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
        },
      },
      is_manifestation: { type: "final" },
      not_manifestation: { type: "final" },
      withdrawn: { type: "final" },
    },
  }),
);

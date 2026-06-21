// Eligibility determination — §300.306.
//
// States:
//   pending (initial)             — evaluation report in hand; group meeting required
//     convene  → in_meeting       — group has assembled; deliberation captured
//     withdraw → withdrawn
//
//   in_meeting
//     determine_eligible     → eligible        (final)
//     determine_not_eligible → not_eligible    (final)
//     withdraw               → withdrawn       (final)

import { assign, setup } from "xstate";

// §300.8 IDEA disability categories.
export type DisabilityCategory =
  | "autism"
  | "deaf_blindness"
  | "deafness"
  | "emotional_disturbance"
  | "hearing_impairment"
  | "intellectual_disability"
  | "multiple_disabilities"
  | "orthopedic_impairment"
  | "other_health_impairment"
  | "specific_learning_disability"
  | "speech_or_language_impairment"
  | "traumatic_brain_injury"
  | "visual_impairment"
  | "developmental_delay";

export interface EligibilityContext {
  readonly evaluationWorkflowId: string | undefined;
  readonly convenedAt: string | undefined;
  readonly determinedAt: string | undefined;
  readonly category: DisabilityCategory | undefined;
  readonly basis: string | undefined;
  readonly withdrawnAt: string | undefined;
}

export type EligibilityEvent =
  | { type: "convene"; at: string }
  | {
      type: "determine_eligible";
      at: string;
      category: DisabilityCategory;
      basis: string;
    }
  | { type: "determine_not_eligible"; at: string; basis: string }
  | { type: "withdraw"; at: string };

const scope = setup({
  types: {
    context: {} as EligibilityContext,
    events: {} as EligibilityEvent,
    input: {} as Partial<EligibilityContext>,
  },
  actions: {
    stampConvened: assign({
      convenedAt: ({ event }) =>
        event.type === "convene" ? event.at : undefined,
    }),
    stampEligible: assign({
      determinedAt: ({ event }) =>
        event.type === "determine_eligible" ? event.at : undefined,
      category: ({ event }) =>
        event.type === "determine_eligible" ? event.category : undefined,
      basis: ({ event }) =>
        event.type === "determine_eligible" ? event.basis : undefined,
    }),
    stampNotEligible: assign({
      determinedAt: ({ event }) =>
        event.type === "determine_not_eligible" ? event.at : undefined,
      basis: ({ event }) =>
        event.type === "determine_not_eligible" ? event.basis : undefined,
    }),
    stampWithdrawn: assign({
      withdrawnAt: ({ event }) =>
        event.type === "withdraw" ? event.at : undefined,
    }),
  },
});

/** Qualified runtime machine id — single source of truth for the literal. */
export const ELIGIBILITY_MACHINE_ID = "eligibility.eligibilityFlow";

export const eligibilityFlowMachine = scope.createMachine({
  id: "eligibilityFlow",
  context: ({ input }) => {
    const i = (input ?? {}) as Partial<EligibilityContext>;
    return {
      evaluationWorkflowId: i.evaluationWorkflowId,
      convenedAt: i.convenedAt,
      determinedAt: i.determinedAt,
      category: i.category,
      basis: i.basis,
      withdrawnAt: i.withdrawnAt,
    };
  },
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
        determine_not_eligible: {
          target: "not_eligible",
          actions: "stampNotEligible",
        },
        withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
      },
    },
    eligible: { type: "final" },
    not_eligible: { type: "final" },
    withdrawn: { type: "final" },
  },
});

export { currentStateOf } from "@plugin/runtime";

export const DISABILITY_CATEGORIES: readonly DisabilityCategory[] = [
  "autism",
  "deaf_blindness",
  "deafness",
  "emotional_disturbance",
  "hearing_impairment",
  "intellectual_disability",
  "multiple_disabilities",
  "orthopedic_impairment",
  "other_health_impairment",
  "specific_learning_disability",
  "speech_or_language_impairment",
  "traumatic_brain_injury",
  "visual_impairment",
  "developmental_delay",
];

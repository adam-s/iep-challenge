/**
 * eligibilityFlowMachine — IDEA initial eligibility determination
 * (34 CFR §300.306, §300.307–§300.311).
 *
 *   pending          (initial)   — eval complete; team must determine
 *     find_eligible  → eligible
 *     find_not       → not_eligible (final)
 *
 *   eligible                     — qualifies for IDEA services
 *     start_initial_iep → initial_iep_required (final)
 *
 *   not_eligible       (final)   — does not qualify; discharged from
 *                                  the IDEA pipeline (Section 504 path
 *                                  is a separate process)
 *   initial_iep_required (final) — handoff to the IEP-meeting machine
 *                                  to draft the initial IEP
 *
 * Team-decision surface. The actor lifecycle is "ARD team decided X
 * at the eligibility meeting" — find_eligible/find_not is recorded
 * by the case manager on behalf of the team. The team-composition
 * requirements (§300.321) are enforced at the meeting layer; this
 * machine just records the decision once made.
 */
import { assign, setup } from "xstate";

export type EligibilityFlowEvent =
  | {
      type: "find_eligible";
      at: string;
      personId: string;
      determinationNotes?: string;
      qualifyingCategories?: readonly string[];
    }
  | {
      type: "find_not";
      at: string;
      personId: string;
      determinationNotes?: string;
    }
  | { type: "start_initial_iep"; at: string; personId: string };

export interface EligibilityFlowContext {
  readonly decidedAt: string | undefined;
  readonly decidedBy: string | undefined;
  readonly determinationNotes: string | undefined;
  readonly qualifyingCategories: readonly string[] | undefined;
  readonly initialIepStartedAt: string | undefined;
}

const scope = setup({
  types: {
    context: {} as EligibilityFlowContext,
    events: {} as EligibilityFlowEvent,
    input: {} as Partial<EligibilityFlowContext>,
  },
  actions: {
    recordEligible: assign({
      decidedAt: ({ context, event }) =>
        event.type === "find_eligible" ? event.at : context.decidedAt,
      decidedBy: ({ context, event }) =>
        event.type === "find_eligible" ? event.personId : context.decidedBy,
      determinationNotes: ({ context, event }) =>
        event.type === "find_eligible" && event.determinationNotes !== undefined
          ? event.determinationNotes
          : context.determinationNotes,
      qualifyingCategories: ({ context, event }) =>
        event.type === "find_eligible" &&
        event.qualifyingCategories !== undefined
          ? event.qualifyingCategories
          : context.qualifyingCategories,
    }),
    recordNot: assign({
      decidedAt: ({ context, event }) =>
        event.type === "find_not" ? event.at : context.decidedAt,
      decidedBy: ({ context, event }) =>
        event.type === "find_not" ? event.personId : context.decidedBy,
      determinationNotes: ({ context, event }) =>
        event.type === "find_not" && event.determinationNotes !== undefined
          ? event.determinationNotes
          : context.determinationNotes,
    }),
    recordInitialIepStart: assign({
      initialIepStartedAt: ({ context, event }) =>
        event.type === "start_initial_iep"
          ? event.at
          : context.initialIepStartedAt,
    }),
  },
});

export const eligibilityFlowMachine = scope.createMachine({
  id: "eligibilityFlow",
  context: ({ input }) => {
    const i = (input ?? {}) as Partial<EligibilityFlowContext>;
    return {
      decidedAt: i.decidedAt,
      decidedBy: i.decidedBy,
      determinationNotes: i.determinationNotes,
      qualifyingCategories: i.qualifyingCategories,
      initialIepStartedAt: i.initialIepStartedAt,
    };
  },
  initial: "pending",
  states: {
    pending: {
      on: {
        find_eligible: { target: "eligible", actions: "recordEligible" },
        find_not: { target: "not_eligible", actions: "recordNot" },
      },
    },
    eligible: {
      on: {
        start_initial_iep: {
          target: "initial_iep_required",
          actions: "recordInitialIepStart",
        },
      },
    },
    not_eligible: { type: "final" },
    initial_iep_required: { type: "final" },
  },
});

export type EligibilityFlowState =
  | "pending"
  | "eligible"
  | "not_eligible"
  | "initial_iep_required";

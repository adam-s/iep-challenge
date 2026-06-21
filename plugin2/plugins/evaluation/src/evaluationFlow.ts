// Evaluation pipeline — §300.301–§300.306.
//
// States:
//   proposed (initial)
//     start_reed       → reed_in_progress    (team reviews existing data)
//     skip_reed        → consent_pending     (initial eval may skip REED)
//     withdraw         → withdrawn
//
//   reed_in_progress
//     complete_reed    → consent_pending     (team has decided what NEW data is needed)
//     determine_no_more_data → no_additional_data_needed  (§300.305(d): no new tests required)
//     withdraw         → withdrawn
//
//   consent_pending          — waiting on §300.300 consent (separate consent workflow tracks the parent decision)
//     consent_granted  → testing
//     consent_refused  → consent_refused
//     withdraw         → withdrawn
//
//   testing                  — assessors are actively evaluating
//     submit_report    → report_ready
//     withdraw         → withdrawn
//
//   report_ready             — report drafted; team can hand off to eligibility decision
//     hand_off_to_eligibility → eligibility_handoff   (final)
//
//   no_additional_data_needed (final)  — §300.305(d): proceed directly to eligibility on existing data
//   consent_refused           (final)
//   withdrawn                 (final)
//   eligibility_handoff       (final)

import { assign, setup } from "xstate";

export type EvaluationKind = "initial" | "reevaluation";

export interface EvaluationContext {
  readonly kind: EvaluationKind;
  readonly summary: string;
  readonly proposedAt: string | undefined;
  readonly reedStartedAt: string | undefined;
  readonly reedCompletedAt: string | undefined;
  readonly consentRequestedAt: string | undefined;
  readonly consentGrantedAt: string | undefined;
  readonly consentRefusedAt: string | undefined;
  readonly testingStartedAt: string | undefined;
  readonly reportReadyAt: string | undefined;
  readonly handedOffToEligibilityAt: string | undefined;
  readonly handedOffEligibilityWorkflowId: string | undefined;
  readonly consentWorkflowId: string | undefined;
  readonly withdrawnAt: string | undefined;
  readonly reedNote: string | undefined;
  readonly reportSummary: string | undefined;
}

export type EvaluationEvent =
  | { type: "start_reed"; at: string }
  | { type: "skip_reed"; at: string; consentWorkflowId?: string }
  | { type: "complete_reed"; at: string; note?: string; consentWorkflowId?: string }
  | { type: "determine_no_more_data"; at: string; note?: string }
  | { type: "consent_granted"; at: string }
  | { type: "consent_refused"; at: string }
  | { type: "submit_report"; at: string; summary?: string }
  | { type: "hand_off_to_eligibility"; at: string; eligibilityWorkflowId: string }
  | { type: "withdraw"; at: string };

const scope = setup({
  types: {
    context: {} as EvaluationContext,
    events: {} as EvaluationEvent,
    input: {} as Partial<EvaluationContext>,
  },
  guards: {
    // skip_reed is only valid for an INITIAL evaluation — §300.305(d)
    // applies to reevaluations, which must walk through REED.
    skipReedAllowed: ({ context }) => context.kind === "initial",
  },
  actions: {
    stampReedStarted: assign({
      reedStartedAt: ({ event }) =>
        event.type === "start_reed" ? event.at : undefined,
    }),
    stampReedCompleted: assign({
      reedCompletedAt: ({ event }) =>
        event.type === "complete_reed" ? event.at : undefined,
      reedNote: ({ event, context }) =>
        event.type === "complete_reed" ? event.note : context.reedNote,
      consentWorkflowId: ({ event, context }) =>
        event.type === "complete_reed"
          ? event.consentWorkflowId
          : context.consentWorkflowId,
      consentRequestedAt: ({ event, context }) =>
        event.type === "complete_reed" ? event.at : context.consentRequestedAt,
    }),
    stampSkippedReed: assign({
      consentRequestedAt: ({ event }) =>
        event.type === "skip_reed" ? event.at : undefined,
      consentWorkflowId: ({ event, context }) =>
        event.type === "skip_reed"
          ? event.consentWorkflowId
          : context.consentWorkflowId,
    }),
    stampNoMoreData: assign({
      reedNote: ({ event, context }) =>
        event.type === "determine_no_more_data" ? event.note : context.reedNote,
    }),
    // One assign per semantic field. consent_granted moves the
    // machine into `testing`, so both the granted-at and the
    // testing-started-at timestamps are stamped — split into two
    // actions for convention parity.
    stampConsentGranted: assign({
      consentGrantedAt: ({ event }) =>
        event.type === "consent_granted" ? event.at : undefined,
    }),
    stampTestingStarted: assign({
      testingStartedAt: ({ event }) =>
        event.type === "consent_granted" ? event.at : undefined,
    }),
    stampConsentRefused: assign({
      consentRefusedAt: ({ event }) =>
        event.type === "consent_refused" ? event.at : undefined,
    }),
    stampReportReady: assign({
      reportReadyAt: ({ event }) =>
        event.type === "submit_report" ? event.at : undefined,
      reportSummary: ({ event, context }) =>
        event.type === "submit_report" ? event.summary : context.reportSummary,
    }),
    stampHandoff: assign({
      handedOffToEligibilityAt: ({ event }) =>
        event.type === "hand_off_to_eligibility" ? event.at : undefined,
      handedOffEligibilityWorkflowId: ({ event }) =>
        event.type === "hand_off_to_eligibility"
          ? event.eligibilityWorkflowId
          : undefined,
    }),
    stampWithdrawn: assign({
      withdrawnAt: ({ event }) =>
        event.type === "withdraw" ? event.at : undefined,
    }),
  },
});

/** Qualified runtime machine id — single source of truth for the literal. */
export const EVALUATION_MACHINE_ID = "evaluation.evaluationFlow";

export const evaluationFlowMachine = scope.createMachine({
  id: "evaluationFlow",
  context: ({ input }) => {
    const i = (input ?? {}) as Partial<EvaluationContext>;
    return {
      kind: i.kind ?? "initial",
      summary: i.summary ?? "",
      proposedAt: i.proposedAt,
      reedStartedAt: i.reedStartedAt,
      reedCompletedAt: i.reedCompletedAt,
      consentRequestedAt: i.consentRequestedAt,
      consentGrantedAt: i.consentGrantedAt,
      consentRefusedAt: i.consentRefusedAt,
      testingStartedAt: i.testingStartedAt,
      reportReadyAt: i.reportReadyAt,
      handedOffToEligibilityAt: i.handedOffToEligibilityAt,
      handedOffEligibilityWorkflowId: i.handedOffEligibilityWorkflowId,
      consentWorkflowId: i.consentWorkflowId,
      withdrawnAt: i.withdrawnAt,
      reedNote: i.reedNote,
      reportSummary: i.reportSummary,
    };
  },
  initial: "proposed",
  states: {
    proposed: {
      on: {
        start_reed: { target: "reed_in_progress", actions: "stampReedStarted" },
        skip_reed: {
          target: "consent_pending",
          guard: "skipReedAllowed",
          actions: "stampSkippedReed",
        },
        withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
      },
    },
    reed_in_progress: {
      on: {
        complete_reed: {
          target: "consent_pending",
          actions: "stampReedCompleted",
        },
        determine_no_more_data: {
          target: "no_additional_data_needed",
          actions: "stampNoMoreData",
        },
        withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
      },
    },
    consent_pending: {
      on: {
        consent_granted: {
          target: "testing",
          actions: ["stampConsentGranted", "stampTestingStarted"],
        },
        consent_refused: {
          target: "consent_refused",
          actions: "stampConsentRefused",
        },
        withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
      },
    },
    testing: {
      on: {
        submit_report: { target: "report_ready", actions: "stampReportReady" },
        withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
      },
    },
    report_ready: {
      on: {
        hand_off_to_eligibility: {
          target: "eligibility_handoff",
          actions: "stampHandoff",
        },
      },
    },
    no_additional_data_needed: { type: "final" },
    consent_refused: { type: "final" },
    eligibility_handoff: { type: "final" },
    withdrawn: { type: "final" },
  },
});

export { currentStateOf } from "@plugin/runtime";

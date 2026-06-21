/**
 * The §300.301–306 evaluation/REED machine. proposed → reed_in_progress (or
 * skip_reed straight to consent, INITIAL evaluations only — the guard) →
 * consent_pending → testing → report_ready → eligibility_handoff. Branches:
 * reed_in_progress can determine_no_more_data (§300.305(d), final); consent can
 * be refused (final); withdraw from any non-terminal state. The skip_reed event
 * carries `kind` so the guard needs no external context hydration. Faithful to
 * plugin2's evaluationFlow.
 */
import { assign, setup } from "xstate";
import { defineFlow } from "@keystone/state-machine";
import { EVALUATION_MACHINE_ID } from "@keystone/plugin-evaluation-common";

export interface EvaluationContext {
  readonly reedStartedAt: string | undefined;
  readonly reedCompletedAt: string | undefined;
  readonly consentRequestedAt: string | undefined;
  readonly consentGrantedAt: string | undefined;
  readonly consentRefusedAt: string | undefined;
  readonly reportReadyAt: string | undefined;
  readonly handedOffAt: string | undefined;
  readonly handedOffEligibilityWorkflowId: string | undefined;
  readonly consentWorkflowId: string | undefined;
  readonly withdrawnAt: string | undefined;
  readonly reedNote: string | undefined;
  readonly reportSummary: string | undefined;
}

export type EvaluationEvent =
  | { type: "start_reed"; at: string }
  | { type: "skip_reed"; at: string; kind: string; consentWorkflowId?: string }
  | { type: "complete_reed"; at: string; note?: string; consentWorkflowId?: string }
  | { type: "determine_no_more_data"; at: string; note?: string }
  | { type: "consent_granted"; at: string }
  | { type: "consent_refused"; at: string }
  | { type: "submit_report"; at: string; summary?: string }
  | { type: "hand_off_to_eligibility"; at: string; eligibilityWorkflowId: string }
  | { type: "withdraw"; at: string };

const scope = setup({
  types: { context: {} as EvaluationContext, events: {} as EvaluationEvent },
  guards: {
    // REED may only be skipped for an INITIAL evaluation (§300.305 applies to reevals).
    skipReedAllowed: ({ event }) => event.type === "skip_reed" && event.kind === "initial",
  },
  actions: {
    stampReedStarted: assign({ reedStartedAt: ({ event }) => (event.type === "start_reed" ? event.at : undefined) }),
    stampReedCompleted: assign({
      reedCompletedAt: ({ event }) => (event.type === "complete_reed" ? event.at : undefined),
      consentRequestedAt: ({ event }) => (event.type === "complete_reed" ? event.at : undefined),
      reedNote: ({ event }) => (event.type === "complete_reed" ? event.note : undefined),
      consentWorkflowId: ({ event }) => (event.type === "complete_reed" ? event.consentWorkflowId : undefined),
    }),
    stampSkippedReed: assign({
      consentRequestedAt: ({ event }) => (event.type === "skip_reed" ? event.at : undefined),
      consentWorkflowId: ({ event }) => (event.type === "skip_reed" ? event.consentWorkflowId : undefined),
    }),
    stampNoMoreData: assign({ reedNote: ({ event }) => (event.type === "determine_no_more_data" ? event.note : undefined) }),
    stampConsentGranted: assign({ consentGrantedAt: ({ event }) => (event.type === "consent_granted" ? event.at : undefined) }),
    stampConsentRefused: assign({ consentRefusedAt: ({ event }) => (event.type === "consent_refused" ? event.at : undefined) }),
    stampReportReady: assign({
      reportReadyAt: ({ event }) => (event.type === "submit_report" ? event.at : undefined),
      reportSummary: ({ event }) => (event.type === "submit_report" ? event.summary : undefined),
    }),
    stampHandoff: assign({
      handedOffAt: ({ event }) => (event.type === "hand_off_to_eligibility" ? event.at : undefined),
      handedOffEligibilityWorkflowId: ({ event }) =>
        event.type === "hand_off_to_eligibility" ? event.eligibilityWorkflowId : undefined,
    }),
    stampWithdrawn: assign({ withdrawnAt: ({ event }) => (event.type === "withdraw" ? event.at : undefined) }),
  },
});

export const evaluationFlowMachine = defineFlow(
  scope.createMachine({
    id: EVALUATION_MACHINE_ID,
    context: {
      reedStartedAt: undefined,
      reedCompletedAt: undefined,
      consentRequestedAt: undefined,
      consentGrantedAt: undefined,
      consentRefusedAt: undefined,
      reportReadyAt: undefined,
      handedOffAt: undefined,
      handedOffEligibilityWorkflowId: undefined,
      consentWorkflowId: undefined,
      withdrawnAt: undefined,
      reedNote: undefined,
      reportSummary: undefined,
    },
    initial: "proposed",
    states: {
      proposed: {
        on: {
          start_reed: { target: "reed_in_progress", actions: "stampReedStarted" },
          skip_reed: { target: "consent_pending", guard: "skipReedAllowed", actions: "stampSkippedReed" },
          withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
        },
      },
      reed_in_progress: {
        on: {
          complete_reed: { target: "consent_pending", actions: "stampReedCompleted" },
          determine_no_more_data: { target: "no_additional_data_needed", actions: "stampNoMoreData" },
          withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
        },
      },
      consent_pending: {
        on: {
          consent_granted: { target: "testing", actions: "stampConsentGranted" },
          consent_refused: { target: "consent_refused", actions: "stampConsentRefused" },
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
        on: { hand_off_to_eligibility: { target: "eligibility_handoff", actions: "stampHandoff" } },
      },
      no_additional_data_needed: { type: "final" },
      consent_refused: { type: "final" },
      eligibility_handoff: { type: "final" },
      withdrawn: { type: "final" },
    },
  }),
);

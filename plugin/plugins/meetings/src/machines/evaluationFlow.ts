/**
 * evaluationFlowMachine — IDEA initial evaluation lifecycle
 * (34 CFR §300.301–§300.305).
 *
 *   requested        — school has identified a possible eval need
 *     send_consent → consent_pending
 *
 *   consent_pending  — Consent for Initial Evaluation sent to parent
 *     grant    → consent_granted
 *     deny     → consent_denied (final)
 *
 *   consent_granted  — federal 60-day evaluation clock starts
 *     begin    → in_progress
 *
 *   in_progress      — evaluator administering assessments
 *     complete → complete
 *
 *   complete         — assessments done; report ready for eligibility
 *     handoff_to_eligibility → eligibility_pending (final)
 *
 *   consent_denied   — final; eval cannot proceed without consent
 *   eligibility_pending — final; handoff to eligibility state machine
 *                          (G2 — meetings_eligibilities).
 *
 * Parent-facing surface: only the named guardian fires grant/deny.
 * Evaluator-facing surface: only the assigned evaluator fires
 * begin / complete. Policy / server-action layer enforces actor.
 */
import { assign, setup } from "xstate";

export type EvaluationFlowEvent =
  | { type: "send_consent"; at: string; personId: string }
  | { type: "grant"; at: string; personId: string; notes?: string }
  | { type: "deny"; at: string; personId: string; notes?: string }
  | { type: "begin"; at: string; personId: string }
  | { type: "complete"; at: string; personId: string; reportRef?: string }
  | { type: "handoff_to_eligibility"; at: string; personId: string };

export interface EvaluationFlowContext {
  readonly requestedAt: string | undefined;
  readonly requestedBy: string | undefined;
  readonly consentSentAt: string | undefined;
  readonly consentDecidedAt: string | undefined;
  readonly consentDecidedBy: string | undefined;
  readonly consentNotes: string | undefined;
  readonly inProgressAt: string | undefined;
  readonly inProgressBy: string | undefined;
  readonly completedAt: string | undefined;
  readonly completedBy: string | undefined;
  readonly reportRef: string | undefined;
}

const scope = setup({
  types: {
    context: {} as EvaluationFlowContext,
    events: {} as EvaluationFlowEvent,
    input: {} as Partial<EvaluationFlowContext>,
  },
  actions: {
    recordConsentSent: assign({
      consentSentAt: ({ context, event }) =>
        event.type === "send_consent" ? event.at : context.consentSentAt,
    }),
    recordGrant: assign({
      consentDecidedAt: ({ context, event }) =>
        event.type === "grant" ? event.at : context.consentDecidedAt,
      consentDecidedBy: ({ context, event }) =>
        event.type === "grant" ? event.personId : context.consentDecidedBy,
      consentNotes: ({ context, event }) =>
        event.type === "grant" && event.notes !== undefined
          ? event.notes
          : context.consentNotes,
    }),
    recordDeny: assign({
      consentDecidedAt: ({ context, event }) =>
        event.type === "deny" ? event.at : context.consentDecidedAt,
      consentDecidedBy: ({ context, event }) =>
        event.type === "deny" ? event.personId : context.consentDecidedBy,
      consentNotes: ({ context, event }) =>
        event.type === "deny" && event.notes !== undefined
          ? event.notes
          : context.consentNotes,
    }),
    recordBegin: assign({
      inProgressAt: ({ context, event }) =>
        event.type === "begin" ? event.at : context.inProgressAt,
      inProgressBy: ({ context, event }) =>
        event.type === "begin" ? event.personId : context.inProgressBy,
    }),
    recordComplete: assign({
      completedAt: ({ context, event }) =>
        event.type === "complete" ? event.at : context.completedAt,
      completedBy: ({ context, event }) =>
        event.type === "complete" ? event.personId : context.completedBy,
      reportRef: ({ context, event }) =>
        event.type === "complete" && event.reportRef !== undefined
          ? event.reportRef
          : context.reportRef,
    }),
  },
});

export const evaluationFlowMachine = scope.createMachine({
  id: "evaluationFlow",
  context: ({ input }) => {
    const i = (input ?? {}) as Partial<EvaluationFlowContext>;
    return {
      requestedAt: i.requestedAt,
      requestedBy: i.requestedBy,
      consentSentAt: i.consentSentAt,
      consentDecidedAt: i.consentDecidedAt,
      consentDecidedBy: i.consentDecidedBy,
      consentNotes: i.consentNotes,
      inProgressAt: i.inProgressAt,
      inProgressBy: i.inProgressBy,
      completedAt: i.completedAt,
      completedBy: i.completedBy,
      reportRef: i.reportRef,
    };
  },
  initial: "requested",
  states: {
    requested: {
      on: {
        send_consent: {
          target: "consent_pending",
          actions: "recordConsentSent",
        },
      },
    },
    consent_pending: {
      on: {
        grant: { target: "consent_granted", actions: "recordGrant" },
        deny: { target: "consent_denied", actions: "recordDeny" },
      },
    },
    consent_granted: {
      on: {
        begin: { target: "in_progress", actions: "recordBegin" },
      },
    },
    in_progress: {
      on: {
        complete: { target: "complete", actions: "recordComplete" },
      },
    },
    complete: {
      on: {
        handoff_to_eligibility: { target: "eligibility_pending" },
      },
    },
    consent_denied: { type: "final" },
    eligibility_pending: { type: "final" },
  },
});

export type EvaluationFlowState =
  | "requested"
  | "consent_pending"
  | "consent_granted"
  | "in_progress"
  | "complete"
  | "consent_denied"
  | "eligibility_pending";

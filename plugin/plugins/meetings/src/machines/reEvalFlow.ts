/**
 * reEvalFlowMachine — triennial re-evaluation
 * (34 CFR §300.303, §300.305).
 *
 * Every student with an IEP must be re-evaluated at least once
 * every three years (the "triennial" — though the team and the
 * parent can agree it's not necessary, in which case the
 * "waived" branch closes the cycle without doing new testing).
 *
 * Mirrors evaluationFlow's shape — consent → in-progress →
 * complete → eligibility-pending — with an added pre-consent
 * "due" gate and a "waived" branch that skips testing when
 * the team and parent agree the existing data is sufficient.
 *
 * States:
 *
 *   not_due        — triennial isn't due yet (default state for
 *                    students with a recent eval). NOT a final
 *                    state; the timer machine transitions it
 *                    when the triennial date approaches.
 *     mark_due → due
 *
 *   due            — within scheduling window
 *     waive_with_team_agreement → waived (final)
 *     send_consent → consent_pending
 *
 *   consent_pending — Re-evaluation consent sent to parent
 *     grant → consent_granted
 *     deny  → consent_denied (final)
 *
 *   consent_granted — clock starts (state-specific timeline)
 *     begin → in_progress
 *
 *   in_progress     — evaluator administering re-eval
 *     complete → complete
 *
 *   complete        — report ready; flows into a new eligibility
 *                     determination (G2)
 *     handoff_to_eligibility → eligibility_re_pending (final)
 *
 *   waived            (final) — team agreement; no new testing
 *   consent_denied    (final) — re-eval cannot proceed
 *   eligibility_re_pending (final) — handoff to G2 for the
 *                                    eligibility-still-met decision
 */
import { assign, setup } from "xstate";

export type ReEvalFlowEvent =
  | { type: "mark_due"; at: string; personId: string }
  | { type: "waive_with_team_agreement"; at: string; personId: string }
  | { type: "send_consent"; at: string; personId: string }
  | { type: "grant"; at: string; personId: string; notes?: string }
  | { type: "deny"; at: string; personId: string; notes?: string }
  | { type: "begin"; at: string; personId: string }
  | { type: "complete"; at: string; personId: string; reportRef?: string }
  | { type: "handoff_to_eligibility"; at: string; personId: string };

export interface ReEvalFlowContext {
  readonly dueAt: string | undefined;
  readonly waivedAt: string | undefined;
  readonly waivedBy: string | undefined;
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
    context: {} as ReEvalFlowContext,
    events: {} as ReEvalFlowEvent,
    input: {} as Partial<ReEvalFlowContext>,
  },
  actions: {
    recordDue: assign({
      dueAt: ({ context, event }) =>
        event.type === "mark_due" ? event.at : context.dueAt,
    }),
    recordWaive: assign({
      waivedAt: ({ context, event }) =>
        event.type === "waive_with_team_agreement"
          ? event.at
          : context.waivedAt,
      waivedBy: ({ context, event }) =>
        event.type === "waive_with_team_agreement"
          ? event.personId
          : context.waivedBy,
    }),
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

export const reEvalFlowMachine = scope.createMachine({
  id: "reEvalFlow",
  context: ({ input }) => {
    const i = (input ?? {}) as Partial<ReEvalFlowContext>;
    return {
      dueAt: i.dueAt,
      waivedAt: i.waivedAt,
      waivedBy: i.waivedBy,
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
  initial: "not_due",
  states: {
    not_due: {
      on: {
        mark_due: { target: "due", actions: "recordDue" },
      },
    },
    due: {
      on: {
        send_consent: {
          target: "consent_pending",
          actions: "recordConsentSent",
        },
        waive_with_team_agreement: {
          target: "waived",
          actions: "recordWaive",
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
        handoff_to_eligibility: { target: "eligibility_re_pending" },
      },
    },
    waived: { type: "final" },
    consent_denied: { type: "final" },
    eligibility_re_pending: { type: "final" },
  },
});

export type ReEvalFlowState =
  | "not_due"
  | "due"
  | "consent_pending"
  | "consent_granted"
  | "in_progress"
  | "complete"
  | "waived"
  | "consent_denied"
  | "eligibility_re_pending";

/**
 * manifestationFlowMachine — manifestation determination
 * (34 CFR §300.530, §300.530(e)).
 *
 * Triggered when a student with an IEP is subject to a
 * disciplinary removal that exceeds 10 cumulative school days
 * in a school year. The team must convene within 10 SCHOOL
 * days of the triggering decision to determine whether the
 * conduct was a manifestation of the student's disability
 * (or a direct result of the LEA's failure to implement the
 * IEP). Outcome determines what happens next:
 *
 *   manifestation       — return to placement (or change with
 *                          parent agreement); functional behavior
 *                          assessment + behavior intervention
 *                          plan required.
 *   no_manifestation    — student may be disciplined like
 *                          peers (but FAPE continues — services
 *                          delivered in alternate setting).
 *
 * States:
 *
 *   owed                  (initial) — 10-day clock started by
 *                                     a removal event
 *     convene → convened
 *
 *   convened                       — team is meeting now
 *     find_manifestation    → manifestation (final)
 *     find_no_manifestation → no_manifestation (final)
 *
 *   manifestation         (final)   — return-to-placement path
 *   no_manifestation      (final)   — disciplinary path continues
 *
 * The 10-school-day timer is enforced at the meeting/audit
 * layer (not in this machine — the machine doesn't know school
 * calendars). What this machine guarantees is that no
 * disciplinary disposition skips the determination meeting.
 */
import { assign, setup } from "xstate";

export type ManifestationFlowEvent =
  | { type: "convene"; at: string; personId: string }
  | {
      type: "find_manifestation";
      at: string;
      personId: string;
      determinationNotes?: string;
    }
  | {
      type: "find_no_manifestation";
      at: string;
      personId: string;
      determinationNotes?: string;
    };

export interface ManifestationFlowContext {
  readonly removalTriggeredAt: string | undefined;
  readonly convenedAt: string | undefined;
  readonly convenedBy: string | undefined;
  readonly decidedAt: string | undefined;
  readonly decidedBy: string | undefined;
  readonly determinationNotes: string | undefined;
}

const scope = setup({
  types: {
    context: {} as ManifestationFlowContext,
    events: {} as ManifestationFlowEvent,
    input: {} as Partial<ManifestationFlowContext>,
  },
  actions: {
    recordConvene: assign({
      convenedAt: ({ context, event }) =>
        event.type === "convene" ? event.at : context.convenedAt,
      convenedBy: ({ context, event }) =>
        event.type === "convene" ? event.personId : context.convenedBy,
    }),
    recordManifestation: assign({
      decidedAt: ({ context, event }) =>
        event.type === "find_manifestation" ? event.at : context.decidedAt,
      decidedBy: ({ context, event }) =>
        event.type === "find_manifestation"
          ? event.personId
          : context.decidedBy,
      determinationNotes: ({ context, event }) =>
        event.type === "find_manifestation" &&
        event.determinationNotes !== undefined
          ? event.determinationNotes
          : context.determinationNotes,
    }),
    recordNoManifestation: assign({
      decidedAt: ({ context, event }) =>
        event.type === "find_no_manifestation" ? event.at : context.decidedAt,
      decidedBy: ({ context, event }) =>
        event.type === "find_no_manifestation"
          ? event.personId
          : context.decidedBy,
      determinationNotes: ({ context, event }) =>
        event.type === "find_no_manifestation" &&
        event.determinationNotes !== undefined
          ? event.determinationNotes
          : context.determinationNotes,
    }),
  },
});

export const manifestationFlowMachine = scope.createMachine({
  id: "manifestationFlow",
  context: ({ input }) => {
    const i = (input ?? {}) as Partial<ManifestationFlowContext>;
    return {
      removalTriggeredAt: i.removalTriggeredAt,
      convenedAt: i.convenedAt,
      convenedBy: i.convenedBy,
      decidedAt: i.decidedAt,
      decidedBy: i.decidedBy,
      determinationNotes: i.determinationNotes,
    };
  },
  initial: "owed",
  states: {
    owed: {
      on: {
        convene: { target: "convened", actions: "recordConvene" },
      },
    },
    convened: {
      on: {
        find_manifestation: {
          target: "manifestation",
          actions: "recordManifestation",
        },
        find_no_manifestation: {
          target: "no_manifestation",
          actions: "recordNoManifestation",
        },
      },
    },
    manifestation: { type: "final" },
    no_manifestation: { type: "final" },
  },
});

export type ManifestationFlowState =
  | "owed"
  | "convened"
  | "manifestation"
  | "no_manifestation";

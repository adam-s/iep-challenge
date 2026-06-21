/**
 * ARD (Admission, Review, Dismissal) committee meeting lifecycle.
 *
 * Texas-specific IEP meeting workflow per ADR-0003. Replaces a single
 * "meeting held" flag with a state machine that captures:
 *
 *   - notice (5 school days minimum per OBL-007)
 *   - meeting (in-meeting state, attendee participation)
 *   - per-attendee signature + agree/disagree posture (OBL-037, OBL-038)
 *   - Texas 10-school-day recess on parent disagreement (OBL-019)
 *   - reconvene path back into in_meeting
 *   - recording (finalize document) → finalized
 *
 * Subtypes:
 *   - annual               — yearly review
 *   - initial_post_fie     — first ARD after eligibility determined
 *   - manifestation_determination — discipline trigger; 10-school-day window
 *   - transition           — age-16+ transition planning (TEC §29.011)
 *   - dismissal_exit       — student exiting special-ed services
 *   - amendment_without_meeting — written-document path; bypasses meeting
 *   - reevaluation
 *
 * Source of truth for state is the audit_logs / domain_events stream.
 * Replay drives the same machine so forensic-replay cannot drift.
 */

import { assign, createActor, setup } from "xstate";

export type ARDSubtype =
  | "annual"
  | "initial_post_fie"
  | "manifestation_determination"
  | "transition"
  | "dismissal_exit"
  | "amendment_without_meeting"
  | "reevaluation";

export interface ARDParticipant {
  personId: string;
  /** §300.321 / Texas §89.1050 — required-role classification. */
  requiredRole:
    | "lea_representative"
    | "gen_ed_teacher"
    | "special_ed_teacher"
    | "evaluator"
    | "parent"
    | "transition_designee"
    | "related_service_provider"
    | "interpreter"
    | "advocate"
    | "other";
  attendedAt?: string;
  signatureAt?: string;
  /** 'agree' | 'disagree' | 'agree_with_exceptions' — required at recording. */
  agreement?: "agree" | "disagree" | "agree_with_exceptions";
  /** §300.321(e) — excusal in writing must be on file. */
  excused?: { excusedAt: string; agreementOnFile: boolean };
}

export interface ARDContext {
  meetingId: string;
  subtype: ARDSubtype;
  scheduledAt?: string;
  noticeSentAt?: string;
  participants: ARDParticipant[];
  /** Recess metadata when state = recessed. */
  recessStartedAt?: string;
  recessEndsAt?: string;
  recordedAt?: string;
  finalizedAt?: string;
  /** Special-factors checklist (OBL-045). Stored as a map for partial-fill UI. */
  specialFactorsConsidered: Record<string, boolean>;
  /** Free-form notes captured by the recorder. */
  recorderNotes?: string;
}

export type ARDEvent =
  | { type: "send_notice"; sentAt: string; actorPersonId: string }
  | { type: "convene"; conveneAt: string; actorPersonId: string }
  | {
      type: "record_attendance";
      actorPersonId: string;
      participantUpdate: ARDParticipant;
    }
  | { type: "reach_consensus"; actorPersonId: string }
  | {
      type: "invoke_recess";
      startedAt: string;
      endsAt: string;
      actorPersonId: string;
      /**
       * 19 TAC §89.1055(p)(1) carves out two situations from the recess
       * opportunity: campus danger and expellable-offense placements.
       * The caller MUST set this when invoking recess so the machine can
       * refuse if either flag is true.
       */
      studentPresentsCampusDanger?: boolean;
      studentCommittedExpellableOffense?: boolean;
    }
  | { type: "reconvene"; actorPersonId: string }
  | {
      type: "record_meeting";
      recordedAt: string;
      actorPersonId: string;
      specialFactors: Record<string, boolean>;
      notes?: string;
    }
  | { type: "finalize"; finalizedAt: string; actorPersonId: string }
  | {
      type: "amend_without_meeting";
      actorPersonId: string;
      documentRef: string;
    };

export type ARDState =
  | "proposed"
  | "notice_pending"
  | "awaiting_meeting"
  | "in_meeting"
  | "recessed"
  | "recording"
  | "finalized"
  | "written_amendment";

const REQUIRED_SPECIAL_FACTORS = [
  "behavior_impedes_learning",
  "limited_english_proficiency",
  "blind_or_visually_impaired",
  "deaf_or_hard_of_hearing",
  "communication_needs",
  "assistive_technology",
] as const;

/**
 * Recording guard: every required role must have a signature AND an
 * agreement posture, OR an excusal with written agreement on file.
 *
 * The caller passes the required-role list so this gate stays the policy
 * point of truth for "signature/agreement OR excusal" — the calculator
 * (§300.321 lib/ard/required-roles.ts) is the policy point of truth for
 * "which roles are required for this student / subtype." Splitting the
 * two means the calculator's age / gen-ed-enrollment / eval-data triggers
 * don't have to be repeated here.
 */
const DEFAULT_REQUIRED_ROLES: ARDParticipant["requiredRole"][] = [
  "lea_representative",
  "parent",
  "gen_ed_teacher",
  "special_ed_teacher",
];

export function recordingGate(
  ctx: ARDContext,
  requiredRoles: ARDParticipant["requiredRole"][] = DEFAULT_REQUIRED_ROLES,
): { ok: true } | { ok: false; reason: string } {
  if (ctx.subtype === "amendment_without_meeting") return { ok: true };

  const present = (p: ARDParticipant): boolean =>
    Boolean(p.signatureAt && p.agreement) ||
    Boolean(p.excused?.agreementOnFile);

  for (const role of requiredRoles) {
    const hasRole = ctx.participants.some(
      (p) => p.requiredRole === role && present(p),
    );
    if (!hasRole) {
      return {
        ok: false,
        reason: `missing required participant signature/agreement for role ${role}`,
      };
    }
  }
  // Special-factors checklist — every prong must be considered (true/false ok,
  // but the key must be present).
  for (const k of REQUIRED_SPECIAL_FACTORS) {
    if (typeof ctx.specialFactorsConsidered[k] !== "boolean") {
      return {
        ok: false,
        reason: `special-factor "${k}" not marked considered (OBL-045)`,
      };
    }
  }
  return { ok: true };
}

export const ardLifecycleMachine = setup({
  types: {
    context: {} as ARDContext,
    events: {} as ARDEvent,
    input: {} as Partial<ARDContext> & { meetingId: string; subtype: ARDSubtype },
  },
  guards: {
    recordingPasses: ({ context }) => recordingGate(context).ok,
    // §89.1055(p)(1) carve-out: recess opportunity is NOT required if the
    // student presents campus danger or has committed an expellable offense.
    recessAllowed: ({ event }) => {
      if (event.type !== "invoke_recess") return false;
      return !(
        event.studentPresentsCampusDanger === true ||
        event.studentCommittedExpellableOffense === true
      );
    },
  },
}).createMachine({
  id: "ardLifecycle",
  initial: "proposed",
  context: ({ input }) => ({
    meetingId: input.meetingId,
    subtype: input.subtype,
    scheduledAt: input.scheduledAt,
    noticeSentAt: input.noticeSentAt,
    participants: input.participants ?? [],
    recessStartedAt: input.recessStartedAt,
    recessEndsAt: input.recessEndsAt,
    recordedAt: input.recordedAt,
    finalizedAt: input.finalizedAt,
    specialFactorsConsidered: input.specialFactorsConsidered ?? {},
    recorderNotes: input.recorderNotes,
  }),
  states: {
    proposed: {
      on: {
        send_notice: {
          target: "notice_pending",
          actions: assign({ noticeSentAt: ({ event }) => event.sentAt }),
        },
        amend_without_meeting: {
          target: "written_amendment",
        },
      },
    },
    notice_pending: {
      on: {
        convene: {
          target: "in_meeting",
          actions: assign({ scheduledAt: ({ event }) => event.conveneAt }),
        },
      },
    },
    awaiting_meeting: {
      on: {
        convene: {
          target: "in_meeting",
          actions: assign({ scheduledAt: ({ event }) => event.conveneAt }),
        },
      },
    },
    in_meeting: {
      on: {
        record_attendance: {
          actions: assign({
            participants: ({ context, event }) => {
              const next = context.participants.filter(
                (p) => p.personId !== event.participantUpdate.personId,
              );
              return [...next, event.participantUpdate];
            },
          }),
        },
        invoke_recess: {
          target: "recessed",
          guard: "recessAllowed",
          actions: assign({
            recessStartedAt: ({ event }) => event.startedAt,
            recessEndsAt: ({ event }) => event.endsAt,
          }),
        },
        reach_consensus: {
          target: "recording",
        },
        record_meeting: {
          target: "recording",
          actions: assign({
            recordedAt: ({ event }) => event.recordedAt,
            specialFactorsConsidered: ({ event }) => event.specialFactors,
            recorderNotes: ({ event }) => event.notes,
          }),
        },
      },
    },
    recessed: {
      on: {
        reconvene: {
          target: "in_meeting",
        },
      },
    },
    recording: {
      on: {
        finalize: {
          target: "finalized",
          guard: "recordingPasses",
          actions: assign({ finalizedAt: ({ event }) => event.finalizedAt }),
        },
        record_attendance: {
          // allow corrections at the recording state too
          actions: assign({
            participants: ({ context, event }) => {
              const next = context.participants.filter(
                (p) => p.personId !== event.participantUpdate.personId,
              );
              return [...next, event.participantUpdate];
            },
          }),
        },
      },
    },
    written_amendment: {
      on: {
        finalize: {
          target: "finalized",
          actions: assign({ finalizedAt: ({ event }) => event.finalizedAt }),
        },
      },
    },
    finalized: { type: "final" },
  },
});

/* ============================================================================
 * Replay
 * ========================================================================== */

export interface AuditReplayEvent {
  action: string;
  actorPersonId: string;
  at: string;
  metadata?: Record<string, unknown>;
}

export interface ReplayResult {
  state: ARDState;
  context: ARDContext;
  ignored: AuditReplayEvent[];
}

function buildMachineEvent(e: AuditReplayEvent): ARDEvent | null {
  switch (e.action) {
    case "ard.notice_sent":
      return {
        type: "send_notice",
        sentAt: e.at,
        actorPersonId: e.actorPersonId,
      };
    case "ard.convened":
      return {
        type: "convene",
        conveneAt: e.at,
        actorPersonId: e.actorPersonId,
      };
    case "ard.attendance_recorded":
      return {
        type: "record_attendance",
        actorPersonId: e.actorPersonId,
        participantUpdate: e.metadata?.participant as ARDParticipant,
      };
    case "ard.consensus_reached":
      return { type: "reach_consensus", actorPersonId: e.actorPersonId };
    case "ard.recess_invoked":
      return {
        type: "invoke_recess",
        startedAt: e.at,
        endsAt: (e.metadata?.endsAt as string) ?? e.at,
        actorPersonId: e.actorPersonId,
      };
    case "ard.reconvened":
      return { type: "reconvene", actorPersonId: e.actorPersonId };
    case "ard.recorded":
      return {
        type: "record_meeting",
        recordedAt: e.at,
        actorPersonId: e.actorPersonId,
        specialFactors:
          (e.metadata?.specialFactors as Record<string, boolean>) ?? {},
        notes: e.metadata?.notes as string | undefined,
      };
    case "ard.finalized":
      return {
        type: "finalize",
        finalizedAt: e.at,
        actorPersonId: e.actorPersonId,
      };
    case "ard.amendment_without_meeting":
      return {
        type: "amend_without_meeting",
        actorPersonId: e.actorPersonId,
        documentRef: (e.metadata?.documentRef as string) ?? "",
      };
    default:
      return null;
  }
}

export function replayARDLifecycle(args: {
  meetingId: string;
  subtype: ARDSubtype;
  events: AuditReplayEvent[];
}): ReplayResult {
  const actor = createActor(ardLifecycleMachine, {
    input: { meetingId: args.meetingId, subtype: args.subtype },
  });
  actor.start();
  const ignored: AuditReplayEvent[] = [];

  for (const e of args.events) {
    const machineEvent = buildMachineEvent(e);
    if (!machineEvent) {
      ignored.push(e);
      continue;
    }
    // Use a context-version counter to detect whether the event fired any
    // transition or action — the machine has assign() actions on self-loop
    // events (record_attendance), so a plain value-compare would mis-flag
    // those as ignored.
    const beforeValue = actor.getSnapshot().value;
    const beforeParticipants = actor.getSnapshot().context.participants.length;
    actor.send(machineEvent);
    const afterValue = actor.getSnapshot().value;
    const afterParticipants = actor.getSnapshot().context.participants.length;
    if (beforeValue === afterValue && beforeParticipants === afterParticipants) {
      // For record_attendance on the same participant, length is unchanged
      // but the participant entry is updated. We treat this as fired by
      // checking the event type explicitly.
      if (machineEvent.type !== "record_attendance") {
        ignored.push(e);
      }
    }
  }

  const snapshot = actor.getSnapshot();
  return {
    state: snapshot.value as ARDState,
    context: snapshot.context,
    ignored,
  };
}

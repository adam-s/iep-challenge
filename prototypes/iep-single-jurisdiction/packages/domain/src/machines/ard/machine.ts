/**
 * ARD (Admission, Review, Dismissal) committee meeting lifecycle.
 *
 * Texas-specific IEP meeting workflow. The legal anchors are
 * 19 TAC §89.1050, 34 CFR §300.321, and 34 CFR §300.324(a)(4) for the
 * amendment-without-meeting path.
 *
 * Expanded from prototypes/iep-case-management's machine to model the full set of
 * branches the user asked us to enforce:
 *
 *   proposed
 *     → send_notice               → notice_pending (5-school-day clock)
 *     → waive_5_day_notice        → in_meeting (parent waiver shortcut)
 *
 *   notice_pending
 *     → convene_meeting [quorum]  → in_meeting
 *
 *   in_meeting
 *     → consensus_reached         → reconciled
 *     → disagree_on_required_elements [recessAllowed]
 *                                 → recess_pending  (10-school-day clock)
 *     → waive_recess              → adjourned_recording
 *     → record_attendance         → in_meeting (self, assigns participants)
 *
 *   recess_pending
 *     → reconvene                 → in_meeting
 *     → force_district_implementation
 *                                 → forced_implementation  (PWN + 5-school-day delay)
 *
 *   reconciled
 *     → sign_agreement            → adjourned_recording
 *
 *   adjourned_recording
 *     → record_meeting            → adjourned_recording (self, assigns special factors)
 *     → compile_deliberations [recordingGatePasses]
 *                                 → finalized
 *
 *   forced_implementation
 *     → finalize_forced           → finalized
 *
 *   finalized   (compound — mirrors 34 CFR §300.324(a)(4) / 19 TAC §89.1050(j))
 *     initial: locked
 *     ├── locked
 *     │     → amend_without_meeting [amendmentScopeAllowed]
 *     │                             → finalized.amendment_drafting
 *     ├── amendment_drafting   (both parties gathering sign-off)
 *     │     → sign_amendment        → finalized.amendment_signed
 *     │     → revoke_amendment      → finalized.locked
 *     └── amendment_signed     (district distributes revised IEP + notifies committee)
 *           → always                → finalized.locked
 *
 *   Revocation: per law a revoked amendment triggers a fresh 5-school-day
 *   meeting notice workflow. That structural exit is out of scope for this
 *   pass; we return to finalized.locked with a revoked-at timestamp and
 *   leave the meeting-notice consequence to the caller. See enforcement-map.md.
 *
 * Source of truth for state is the audit_logs / domain_events stream.
 * Replay drives the same machine so forensic-replay cannot drift.
 */

import { assign, createActor, setup, type StateValue } from "xstate";
import {
  type AmendmentField,
  amendmentScopeAllowed,
} from "./amendment-scope";

export type ARDSubtype =
  | "annual"
  | "initial_post_fie"
  | "manifestation_determination"
  | "transition"
  | "dismissal_exit"
  | "amendment_without_meeting"
  | "reevaluation";

export type ARDRequiredRole =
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

export interface ARDParticipant {
  personId: string;
  /** §300.321 / Texas §89.1050 — required-role classification. */
  requiredRole: ARDRequiredRole;
  /** Pre-meeting RSVP — implementer accepted attendance via the
   * invitations surface. Distinct from attendedAt (case-manager stamps
   * the latter at the meeting). Informational; no machine guard reads
   * it. */
  confirmedAt?: string;
  attendedAt?: string;
  signatureAt?: string;
  /** OBL-037/038 — agreement posture required at recording. */
  agreement?: "agree" | "disagree" | "agree_with_exceptions";
  /** §300.321(e) / OBL-049 — written excusal with agreement on file. */
  excused?: { excusedAt: string; agreementOnFile: boolean };
  /** §300.321(e) — written input submitted when an implementer declines
   * attendance. Required for excusal to be valid (the input substitutes
   * for attendance). */
  writtenInput?: string;
}

export interface ARDContext {
  meetingId: string;
  subtype: ARDSubtype;
  scheduledAt?: string;
  noticeSentAt?: string;
  noticeWaiverSigned: boolean;
  participants: ARDParticipant[];
  /** Quorum required for *this* meeting (set by caller from required-roles calc). */
  requiredRoles: ARDRequiredRole[];
  /** Recess metadata when state = recess_pending. */
  recessStartedAt?: string;
  recessEndsAt?: string;
  recessWaivedAt?: string;
  /** Set when state = forced_implementation. */
  forcedImplementationAt?: string;
  recordedAt?: string;
  finalizedAt?: string;
  /** Special-factors checklist (OBL-045). */
  specialFactorsConsidered: Record<string, boolean>;
  /** Free-form notes captured by the recorder. */
  recorderNotes?: string;
  /** 19 TAC §89.1055(p)(1) carve-outs that block the recess opportunity. */
  activePhysicalDanger: boolean;
  expellableOffense: boolean;
  /** Amendment-draft tracking (FINALIZED self-loops). */
  amendmentDraftStartedAt?: string;
  amendmentSignedAt?: string;
  amendmentRevokedAt?: string;
}

export type ARDEvent =
  | { type: "send_notice"; sentAt: string; actorPersonId: string }
  | { type: "waive_5_day_notice"; at: string; actorPersonId: string }
  | { type: "convene_meeting"; conveneAt: string; actorPersonId: string }
  | {
      type: "record_attendance";
      actorPersonId: string;
      participantUpdate: ARDParticipant;
    }
  | { type: "consensus_reached"; at: string; actorPersonId: string }
  | {
      type: "disagree_on_required_elements";
      startedAt: string;
      endsAt: string;
      actorPersonId: string;
    }
  | { type: "reconvene"; at: string; actorPersonId: string }
  | {
      type: "force_district_implementation";
      at: string;
      actorPersonId: string;
    }
  | { type: "waive_recess"; at: string; actorPersonId: string }
  | { type: "sign_agreement"; at: string; actorPersonId: string }
  | {
      type: "record_meeting";
      recordedAt: string;
      actorPersonId: string;
      specialFactors: Record<string, boolean>;
      notes?: string;
    }
  | { type: "compile_deliberations"; at: string; actorPersonId: string }
  | { type: "finalize_forced"; at: string; actorPersonId: string }
  | {
      type: "amend_without_meeting";
      at: string;
      actorPersonId: string;
      scopeDiff: { fields: AmendmentField[] };
    }
  | { type: "sign_amendment"; at: string; actorPersonId: string }
  | { type: "revoke_amendment"; at: string; actorPersonId: string; reason?: string };

export type ARDTopLevelState =
  | "proposed"
  | "notice_pending"
  | "in_meeting"
  | "reconciled"
  | "recess_pending"
  | "adjourned_recording"
  | "forced_implementation"
  | "finalized";

/**
 * Dotted leaf state — the deepest active substate. For atomic top-level
 * states this equals the top-level key; for compound `finalized` it is one
 * of the children. Canonical form: `state.toStrings().at(-1)`.
 */
export type ARDState =
  | "proposed"
  | "notice_pending"
  | "in_meeting"
  | "reconciled"
  | "recess_pending"
  | "adjourned_recording"
  | "forced_implementation"
  | "finalized.locked"
  | "finalized.amendment_drafting"
  | "finalized.amendment_signed";

/**
 * Flatten an XState `state.value` to a dotted leaf string ("finalized.locked").
 * Matches the deepest entry of `state.toStrings()`. Use everywhere we persist
 * or compare current state.
 */
export function stringifyState(value: StateValue): string {
  if (typeof value === "string") return value;
  const key = Object.keys(value)[0];
  if (!key) return "";
  const child = (value as Record<string, StateValue>)[key];
  const childStr = stringifyState(child);
  return childStr ? `${key}.${childStr}` : key;
}

/** Top-level state name — strips any nested child path. */
export function topLevelState(value: StateValue | string): ARDTopLevelState {
  const s = typeof value === "string" ? value : stringifyState(value);
  const top = s.split(".", 1)[0];
  return top as ARDTopLevelState;
}

export const REQUIRED_SPECIAL_FACTORS = [
  "behavior_impedes_learning",
  "limited_english_proficiency",
  "blind_or_visually_impaired",
  "deaf_or_hard_of_hearing",
  "communication_needs",
  "assistive_technology",
] as const;

/**
 * Quorum gate: at convene_meeting, every required role must be either
 * present-and-attended OR validly excused (excusal_form on file). 34 CFR
 * §300.321; 19 TAC §89.1050(d).
 */
export function quorumGate(
  ctx: ARDContext,
): { ok: true } | { ok: false; reason: string } {
  if (ctx.subtype === "amendment_without_meeting") return { ok: true };
  const present = (p: ARDParticipant): boolean =>
    Boolean(p.attendedAt) || Boolean(p.excused?.agreementOnFile);
  for (const role of ctx.requiredRoles) {
    const hasRole = ctx.participants.some(
      (p) => p.requiredRole === role && present(p),
    );
    if (!hasRole) {
      return {
        ok: false,
        reason: `quorum: missing required role ${role} (not attended and not excused with agreement on file)`,
      };
    }
  }
  return { ok: true };
}

/**
 * Recording gate: at compile_deliberations, every required role must have
 * a signature + agreement posture (OBL-037/038) OR an excusal with
 * agreement on file (OBL-049), AND all six special-factors keys must be
 * marked considered (OBL-045 / 19 TAC §89.1050(o)).
 */
export function recordingGate(
  ctx: ARDContext,
): { ok: true } | { ok: false; reason: string } {
  if (ctx.subtype === "amendment_without_meeting") return { ok: true };

  const present = (p: ARDParticipant): boolean =>
    Boolean(p.signatureAt && p.agreement) ||
    Boolean(p.excused?.agreementOnFile);

  for (const role of ctx.requiredRoles) {
    const hasRole = ctx.participants.some(
      (p) => p.requiredRole === role && present(p),
    );
    if (!hasRole) {
      return {
        ok: false,
        reason: `recording: missing required participant signature/agreement for role ${role}`,
      };
    }
  }
  // OBL-038 / 19 TAC §89.1050(f) — a recorded "disagree" from any required
  // role blocks finalization. The decision is by team consensus, not by
  // majority vote; the team must recess (OBL-019) and reconvene with a
  // proposal that reaches consensus. Excused participants are out of
  // scope here — they couldn't disagree at the table. "agree_with_exceptions"
  // is a partial agreement and does NOT block.
  for (const role of ctx.requiredRoles) {
    const dissenter = ctx.participants.find(
      (p) =>
        p.requiredRole === role &&
        p.agreement === "disagree" &&
        !p.excused?.agreementOnFile,
    );
    if (dissenter) {
      return {
        ok: false,
        reason: `recording: required role ${role} recorded disagreement (OBL-038 / 19 TAC §89.1050(f)); recess and reconvene per OBL-019`,
      };
    }
  }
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
    input: {} as Partial<ARDContext> & {
      meetingId: string;
      subtype: ARDSubtype;
    },
  },
  guards: {
    /** Quorum check at convene_meeting. */
    quorumPresent: ({ context }) => quorumGate(context).ok,
    /** Recording gate at compile_deliberations. */
    recordingPasses: ({ context }) => recordingGate(context).ok,
    /**
     * 19 TAC §89.1055(p)(1): recess opportunity is NOT available if the
     * student presents campus danger or has committed an expellable offense.
     */
    recessAllowed: ({ context }) =>
      !(context.activePhysicalDanger || context.expellableOffense),
    /**
     * 19 TAC §89.1050(j) / 34 CFR §300.324(a)(4): amendment-without-meeting
     * only permitted for green-zone field changes. Red-zone changes
     * (placement, eligibility, MDR, goal-text, services-needing-consent)
     * require a full ARD.
     */
    amendmentInScope: ({ event }) => {
      if (event.type !== "amend_without_meeting") return false;
      return amendmentScopeAllowed(event.scopeDiff.fields).ok;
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
    noticeWaiverSigned: input.noticeWaiverSigned ?? false,
    participants: input.participants ?? [],
    requiredRoles: input.requiredRoles ?? [
      "lea_representative",
      "parent",
      "gen_ed_teacher",
      "special_ed_teacher",
    ],
    recessStartedAt: input.recessStartedAt,
    recessEndsAt: input.recessEndsAt,
    recessWaivedAt: input.recessWaivedAt,
    forcedImplementationAt: input.forcedImplementationAt,
    recordedAt: input.recordedAt,
    finalizedAt: input.finalizedAt,
    specialFactorsConsidered: input.specialFactorsConsidered ?? {},
    recorderNotes: input.recorderNotes,
    activePhysicalDanger: input.activePhysicalDanger ?? false,
    expellableOffense: input.expellableOffense ?? false,
    amendmentDraftStartedAt: input.amendmentDraftStartedAt,
    amendmentSignedAt: input.amendmentSignedAt,
    amendmentRevokedAt: input.amendmentRevokedAt,
  }),
  states: {
    proposed: {
      on: {
        send_notice: {
          target: "notice_pending",
          actions: assign({ noticeSentAt: ({ event }) => event.sentAt }),
        },
        waive_5_day_notice: {
          target: "in_meeting",
          actions: assign({
            noticeWaiverSigned: () => true,
            noticeSentAt: ({ event }) => event.at,
          }),
        },
      },
    },
    notice_pending: {
      on: {
        convene_meeting: {
          target: "in_meeting",
          guard: "quorumPresent",
          actions: assign({ scheduledAt: ({ event }) => event.conveneAt }),
        },
        record_attendance: {
          actions: assign({
            participants: ({ context, event }) =>
              upsertParticipant(context.participants, event.participantUpdate),
          }),
        },
      },
    },
    in_meeting: {
      on: {
        record_attendance: {
          actions: assign({
            participants: ({ context, event }) =>
              upsertParticipant(context.participants, event.participantUpdate),
          }),
        },
        consensus_reached: {
          target: "reconciled",
        },
        disagree_on_required_elements: {
          target: "recess_pending",
          guard: "recessAllowed",
          actions: assign({
            recessStartedAt: ({ event }) => event.startedAt,
            recessEndsAt: ({ event }) => event.endsAt,
          }),
        },
        waive_recess: {
          target: "adjourned_recording",
          actions: assign({ recessWaivedAt: ({ event }) => event.at }),
        },
      },
    },
    reconciled: {
      on: {
        sign_agreement: {
          target: "adjourned_recording",
          actions: assign({
            participants: ({ context, event }) =>
              context.participants.map((p) =>
                p.signatureAt ? p : { ...p, signatureAt: event.at },
              ),
          }),
        },
        record_attendance: {
          actions: assign({
            participants: ({ context, event }) =>
              upsertParticipant(context.participants, event.participantUpdate),
          }),
        },
      },
    },
    recess_pending: {
      on: {
        reconvene: {
          target: "in_meeting",
        },
        force_district_implementation: {
          target: "forced_implementation",
          actions: assign({
            forcedImplementationAt: ({ event }) => event.at,
          }),
        },
      },
    },
    adjourned_recording: {
      on: {
        record_meeting: {
          actions: assign({
            recordedAt: ({ event }) => event.recordedAt,
            specialFactorsConsidered: ({ event }) => event.specialFactors,
            recorderNotes: ({ event }) => event.notes,
          }),
        },
        record_attendance: {
          actions: assign({
            participants: ({ context, event }) =>
              upsertParticipant(context.participants, event.participantUpdate),
          }),
        },
        compile_deliberations: {
          target: "finalized",
          guard: "recordingPasses",
          actions: assign({ finalizedAt: ({ event }) => event.at }),
        },
      },
    },
    forced_implementation: {
      on: {
        finalize_forced: {
          target: "finalized",
          actions: assign({ finalizedAt: ({ event }) => event.at }),
        },
      },
    },
    finalized: {
      initial: "locked",
      states: {
        locked: {
          on: {
            amend_without_meeting: {
              target: "amendment_drafting",
              guard: "amendmentInScope",
              actions: assign({
                amendmentDraftStartedAt: ({ event }) => event.at,
                amendmentSignedAt: () => undefined,
                amendmentRevokedAt: () => undefined,
              }),
            },
          },
        },
        amendment_drafting: {
          on: {
            sign_amendment: {
              target: "amendment_signed",
              actions: assign({
                amendmentSignedAt: ({ event }) => event.at,
              }),
            },
            revoke_amendment: {
              target: "locked",
              actions: assign({
                amendmentRevokedAt: ({ event }) => event.at,
              }),
            },
          },
        },
        amendment_signed: {
          // 34 CFR §300.324(a)(4)(ii): district distributes revised IEP +
          // notifies committee. Modeled as immediate return to locked.
          always: { target: "locked" },
        },
      },
    },
  },
});

function upsertParticipant(
  list: ARDParticipant[],
  update: ARDParticipant,
): ARDParticipant[] {
  const next = list.filter((p) => p.personId !== update.personId);
  return [...next, update];
}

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
  ignored: Array<{ event: AuditReplayEvent; reason: string }>;
  /** Ordered list of state transitions that actually fired. */
  trajectory: Array<{
    event: string;
    from: ARDState;
    to: ARDState;
    at: string;
    actorPersonId?: string;
  }>;
}

function buildMachineEvent(e: AuditReplayEvent): ARDEvent | null {
  switch (e.action) {
    case "ard.notice_sent":
      return {
        type: "send_notice",
        sentAt: e.at,
        actorPersonId: e.actorPersonId,
      };
    case "ard.notice_waived":
      return {
        type: "waive_5_day_notice",
        at: e.at,
        actorPersonId: e.actorPersonId,
      };
    case "ard.convened":
      return {
        type: "convene_meeting",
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
      return {
        type: "consensus_reached",
        at: e.at,
        actorPersonId: e.actorPersonId,
      };
    case "ard.disagreed":
    case "ard.recess_invoked":
      return {
        type: "disagree_on_required_elements",
        startedAt: e.at,
        endsAt: (e.metadata?.endsAt as string) ?? e.at,
        actorPersonId: e.actorPersonId,
      };
    case "ard.reconvened":
      return {
        type: "reconvene",
        at: e.at,
        actorPersonId: e.actorPersonId,
      };
    case "ard.recess_waived":
      return {
        type: "waive_recess",
        at: e.at,
        actorPersonId: e.actorPersonId,
      };
    case "ard.signed":
      return {
        type: "sign_agreement",
        at: e.at,
        actorPersonId: e.actorPersonId,
      };
    case "ard.recorded":
      return {
        type: "record_meeting",
        recordedAt: e.at,
        actorPersonId: e.actorPersonId,
        specialFactors:
          (e.metadata?.specialFactors as Record<string, boolean>) ?? {},
        notes: e.metadata?.notes as string | undefined,
      };
    case "ard.deliberations_compiled":
    case "ard.finalized":
      return {
        type: "compile_deliberations",
        at: e.at,
        actorPersonId: e.actorPersonId,
      };
    case "ard.force_implementation":
      return {
        type: "force_district_implementation",
        at: e.at,
        actorPersonId: e.actorPersonId,
      };
    case "ard.finalized_forced":
      return {
        type: "finalize_forced",
        at: e.at,
        actorPersonId: e.actorPersonId,
      };
    case "ard.amendment_proposed":
      return {
        type: "amend_without_meeting",
        at: e.at,
        actorPersonId: e.actorPersonId,
        scopeDiff: (e.metadata?.scopeDiff as { fields: AmendmentField[] }) ?? {
          fields: [],
        },
      };
    case "ard.amendment_signed":
      return {
        type: "sign_amendment",
        at: e.at,
        actorPersonId: e.actorPersonId,
      };
    case "ard.amendment_revoked":
      return {
        type: "revoke_amendment",
        at: e.at,
        actorPersonId: e.actorPersonId,
        reason: e.metadata?.reason as string | undefined,
      };
    default:
      return null;
  }
}

export function replayARDLifecycle(args: {
  meetingId: string;
  subtype: ARDSubtype;
  initialContext?: Partial<ARDContext>;
  events: AuditReplayEvent[];
}): ReplayResult {
  const actor = createActor(ardLifecycleMachine, {
    input: {
      meetingId: args.meetingId,
      subtype: args.subtype,
      ...args.initialContext,
    },
  });
  actor.start();
  const ignored: Array<{ event: AuditReplayEvent; reason: string }> = [];
  const trajectory: ReplayResult["trajectory"] = [];

  for (const e of args.events) {
    const machineEvent = buildMachineEvent(e);
    if (!machineEvent) {
      ignored.push({ event: e, reason: "unknown audit action" });
      continue;
    }
    // Whole-context fingerprint so we catch self-loops with assigns
    // (record_attendance, sign_amendment, etc.) as "fired" but mark
    // guard-rejected transitions as "ignored".
    const beforeValue = stringifyState(actor.getSnapshot().value);
    const beforeCtx = JSON.stringify(actor.getSnapshot().context);
    actor.send(machineEvent);
    const afterValue = stringifyState(actor.getSnapshot().value);
    const afterCtx = JSON.stringify(actor.getSnapshot().context);
    const movedState = beforeValue !== afterValue;
    const mutatedContext = beforeCtx !== afterCtx;
    if (!movedState && !mutatedContext) {
      ignored.push({
        event: e,
        reason: `event ${machineEvent.type} did not fire in state ${beforeValue} (guard rejected, or no handler)`,
      });
      continue;
    }
    if (movedState) {
      trajectory.push({
        event: machineEvent.type,
        from: beforeValue as ARDState,
        to: afterValue as ARDState,
        at: e.at,
        actorPersonId: e.actorPersonId,
      });
    }
  }

  const snapshot = actor.getSnapshot();
  return {
    state: stringifyState(snapshot.value) as ARDState,
    context: snapshot.context,
    ignored,
    trajectory,
  };
}

/**
 * ardLifecycleMachine — initial-meeting (post-FIE) ARD state machine.
 *
 * Lifted from apps/meetings/src/lib/lifecycle/ard-lifecycle.ts +
 * library/ard.ts. The plugin version differs in two ways:
 *
 *   1. Gate severity coupling lifted out. The original machine
 *      consulted getConfig().gates[OBL-N].severity to bypass blocks
 *      when severity was warn/off. In the plugin world the gate
 *      severities live on plugin-meetings-config; rather than wire
 *      that read through actor input, callers pass the resolved
 *      flags into the input context (`gateBypass.quorum`,
 *      `gateBypass.recording`, `gateBypass.factors`).
 *
 *   2. signatureCeremony sub-machine NOT invoked here. The original
 *      machine invoked a child actor inside the `signatures` region.
 *      The plugin version keeps signatures as a sibling top-level
 *      machine (signatureCeremonyMachine in machines/signatureCeremony.ts);
 *      the parent transitions to `adjourned_recording` and the
 *      caller advances the signatures region to complete by sending
 *      `signatures_complete` once the sibling machine reaches done.
 *
 * State graph (13 reachable states):
 *
 *   proposed                                          (initial)
 *     send_notice              → notice_pending
 *     waive_5_day_notice       → in_meeting
 *
 *   notice_pending
 *     convene_meeting [quorum] → in_meeting
 *     record_attendance        → notice_pending (self)
 *
 *   in_meeting
 *     consensus_reached        → reconciled
 *     disagree [recessAllowed] → recess_pending
 *     waive_recess             → adjourned_recording
 *     record_attendance        → in_meeting (self)
 *
 *   reconciled
 *     sign_agreement           → adjourned_recording
 *     record_attendance        → reconciled (self)
 *
 *   recess_pending
 *     reconvene                → in_meeting
 *     force_implementation     → forced_implementation
 *
 *   adjourned_recording (PARALLEL)
 *     ├── factors      { incomplete, complete (final) }
 *     │     always → complete [allFactorsMarked]
 *     └── signatures  { collecting, complete (final) }
 *           signatures_complete → complete
 *     onDone → finalized.locked
 *
 *   forced_implementation
 *     finalize_forced          → finalized.locked
 *
 *   finalized.locked (final)
 *
 * That's 8 top-level states + 2 parallel regions × 2 substates each =
 * 12 distinct nodes; add finalized.locked as the dotted-leaf rest-state
 * = 13 named states the persistence layer can land on.
 */
import { assign, setup } from "xstate";
import type { AgreementPosture, RequiredRole } from "../tables.js";

/* ============================================================================
 * Types
 * ========================================================================== */

export interface ParticipantContext {
  readonly personId: string;
  readonly requiredRole: RequiredRole;
  readonly attendedAt?: string | undefined;
  readonly signatureAt?: string | undefined;
  readonly agreement?: AgreementPosture | undefined;
  readonly excused?:
    | {
        readonly excusedAt: string;
        readonly agreementOnFile: boolean;
      }
    | undefined;
}

export interface ARDContext {
  readonly noticeSentAt: string | undefined;
  readonly noticeWaiverSignedAt: string | undefined;
  readonly scheduledAt: string | undefined;
  readonly heldAt: string | undefined;
  readonly recessStartedAt: string | undefined;
  readonly recessEndsAt: string | undefined;
  readonly recessWaivedAt: string | undefined;
  readonly forcedImplementationAt: string | undefined;
  readonly finalizedAt: string | undefined;
  readonly specialFactorsConsidered: Readonly<Record<string, boolean>>;
  readonly recorderNotes: string | undefined;
  readonly activePhysicalDanger: boolean;
  readonly expellableOffense: boolean;
  readonly requiredRoles: readonly RequiredRole[];
  readonly participants: readonly ParticipantContext[];
  readonly knownFactorIds: readonly string[];
  /** Resolved-at-creation gate bypass flags. When true the
   * corresponding in-machine guard short-circuits to allow. */
  readonly gateBypass: {
    readonly quorum: boolean;
    readonly recording: boolean;
    readonly factors: boolean;
  };
}

export type ARDEvent =
  | { type: "send_notice"; at: string }
  | { type: "waive_5_day_notice"; at: string }
  | { type: "convene_meeting"; at: string }
  | {
      type: "record_attendance";
      participant: ParticipantContext;
    }
  | { type: "consensus_reached" }
  | { type: "disagree"; startedAt: string; endsAt: string }
  | { type: "waive_recess"; at: string }
  | { type: "reconvene" }
  | { type: "force_implementation"; at: string }
  | {
      type: "sign_agreement";
      at: string;
    }
  | {
      type: "sign";
      personId: string;
      at: string;
      agreement: AgreementPosture;
    }
  | {
      type: "excuse";
      personId: string;
      at: string;
      inputOnFile: boolean;
    }
  | {
      type: "record_meeting";
      specialFactors: Record<string, boolean>;
      notes?: string;
    }
  | { type: "signatures_complete" }
  | { type: "finalize_forced"; at: string };

export interface GuardResult {
  readonly ok: boolean;
  readonly reason?: string;
}

/* ============================================================================
 * Standalone guards — exported so callers can inspect the reason a
 * transition would block (the in-machine guards return bare booleans).
 * ========================================================================== */

export function quorumGate(ctx: ARDContext): GuardResult {
  const present = (p: ParticipantContext): boolean =>
    Boolean(p.attendedAt) || Boolean(p.excused?.agreementOnFile);
  for (const role of ctx.requiredRoles) {
    const ok = ctx.participants.some(
      (p) => p.requiredRole === role && present(p),
    );
    if (!ok) {
      return {
        ok: false,
        reason: `quorum: missing required role ${role}`,
      };
    }
  }
  return { ok: true };
}

export function recordingGate(ctx: ARDContext): GuardResult {
  const signed = (p: ParticipantContext): boolean =>
    Boolean(p.signatureAt !== undefined && p.agreement !== undefined) ||
    Boolean(p.excused?.agreementOnFile);
  for (const role of ctx.requiredRoles) {
    const ok = ctx.participants.some(
      (p) => p.requiredRole === role && signed(p),
    );
    if (!ok) {
      return {
        ok: false,
        reason: `recording: missing signature/agreement for ${role}`,
      };
    }
  }
  for (const factor of ctx.knownFactorIds) {
    if (typeof ctx.specialFactorsConsidered[factor] !== "boolean") {
      return {
        ok: false,
        reason: `factor "${factor}" not marked considered`,
      };
    }
  }
  return { ok: true };
}

export function recessAllowed(ctx: ARDContext): GuardResult {
  if (ctx.activePhysicalDanger) {
    return {
      ok: false,
      reason: "recess unavailable: active physical danger",
    };
  }
  if (ctx.expellableOffense) {
    return {
      ok: false,
      reason: "recess unavailable: expellable offense",
    };
  }
  return { ok: true };
}

/* ============================================================================
 * Helper — pure
 * ========================================================================== */

function upsertParticipant(
  list: readonly ParticipantContext[],
  next: ParticipantContext,
): readonly ParticipantContext[] {
  return [...list.filter((p) => p.personId !== next.personId), next];
}

/* ============================================================================
 * Machine
 * ========================================================================== */

const scope = setup({
  types: {
    context: {} as ARDContext,
    events: {} as ARDEvent,
    input: {} as Partial<ARDContext>,
  },
  guards: {
    quorumPresent: ({ context }) => {
      if (context.gateBypass.quorum) return true;
      return quorumGate(context).ok;
    },
    recessIsAllowed: ({ context }) => recessAllowed(context).ok,
    allFactorsMarked: ({ context }) => {
      if (context.gateBypass.factors) return true;
      for (const factor of context.knownFactorIds) {
        if (typeof context.specialFactorsConsidered[factor] !== "boolean") {
          return false;
        }
      }
      return true;
    },
  },
  actions: {
    stampNoticeSent: assign({
      noticeSentAt: ({ event }) =>
        event.type === "send_notice" ? event.at : undefined,
    }),
    stampNoticeWaived: assign({
      noticeWaiverSignedAt: ({ event }) =>
        event.type === "waive_5_day_notice" ? event.at : undefined,
      noticeSentAt: ({ context, event }) =>
        event.type === "waive_5_day_notice"
          ? (context.noticeSentAt ?? event.at)
          : context.noticeSentAt,
    }),
    stampConvene: assign({
      scheduledAt: ({ context, event }) =>
        event.type === "convene_meeting"
          ? (context.scheduledAt ?? event.at)
          : context.scheduledAt,
      heldAt: ({ event }) =>
        event.type === "convene_meeting" ? event.at : undefined,
    }),
    stampRecessStarted: assign({
      recessStartedAt: ({ event }) =>
        event.type === "disagree" ? event.startedAt : undefined,
      recessEndsAt: ({ event }) =>
        event.type === "disagree" ? event.endsAt : undefined,
    }),
    stampRecessWaived: assign({
      recessWaivedAt: ({ event }) =>
        event.type === "waive_recess" ? event.at : undefined,
    }),
    stampForceImplementation: assign({
      forcedImplementationAt: ({ event }) =>
        event.type === "force_implementation" ? event.at : undefined,
    }),
    stampFinalized: assign({
      finalizedAt: ({ context, event }) => {
        if (event.type === "finalize_forced") return event.at;
        return context.finalizedAt ?? new Date().toISOString();
      },
    }),
    recordParticipant: assign({
      participants: ({ context, event }) =>
        event.type === "record_attendance"
          ? upsertParticipant(context.participants, event.participant)
          : context.participants,
    }),
    applySign: assign({
      participants: ({ context, event }) => {
        if (event.type !== "sign") return context.participants;
        return context.participants.map((p) =>
          p.personId === event.personId
            ? { ...p, signatureAt: event.at, agreement: event.agreement }
            : p,
        );
      },
    }),
    applyExcuse: assign({
      participants: ({ context, event }) => {
        if (event.type !== "excuse") return context.participants;
        return context.participants.map((p) =>
          p.personId === event.personId
            ? {
                ...p,
                excused: {
                  excusedAt: event.at,
                  agreementOnFile: event.inputOnFile,
                },
              }
            : p,
        );
      },
    }),
    stampUnsignedSignatures: assign({
      participants: ({ context, event }) => {
        if (event.type !== "sign_agreement") return context.participants;
        return context.participants.map((p) =>
          p.signatureAt !== undefined ? p : { ...p, signatureAt: event.at },
        );
      },
    }),
    recordSpecialFactors: assign({
      specialFactorsConsidered: ({ context, event }) =>
        event.type === "record_meeting"
          ? event.specialFactors
          : context.specialFactorsConsidered,
      recorderNotes: ({ context, event }) =>
        event.type === "record_meeting"
          ? (event.notes ?? context.recorderNotes)
          : context.recorderNotes,
    }),
  },
});

export const ardLifecycleMachine = scope.createMachine({
  id: "ardLifecycle",
  context: ({ input }) => {
    const i = (input ?? {}) as Partial<ARDContext>;
    return {
      noticeSentAt: i.noticeSentAt,
      noticeWaiverSignedAt: i.noticeWaiverSignedAt,
      scheduledAt: i.scheduledAt,
      heldAt: i.heldAt,
      recessStartedAt: i.recessStartedAt,
      recessEndsAt: i.recessEndsAt,
      recessWaivedAt: i.recessWaivedAt,
      forcedImplementationAt: i.forcedImplementationAt,
      finalizedAt: i.finalizedAt,
      specialFactorsConsidered: i.specialFactorsConsidered ?? {},
      recorderNotes: i.recorderNotes,
      activePhysicalDanger: i.activePhysicalDanger ?? false,
      expellableOffense: i.expellableOffense ?? false,
      requiredRoles: i.requiredRoles ?? [],
      participants: i.participants ?? [],
      knownFactorIds: i.knownFactorIds ?? [],
      gateBypass: i.gateBypass ?? {
        quorum: false,
        recording: false,
        factors: false,
      },
    };
  },
  initial: "proposed",
  states: {
    proposed: {
      on: {
        send_notice: { target: "notice_pending", actions: "stampNoticeSent" },
        waive_5_day_notice: {
          target: "in_meeting",
          actions: "stampNoticeWaived",
        },
      },
    },
    notice_pending: {
      on: {
        record_attendance: { actions: "recordParticipant" },
        convene_meeting: {
          target: "in_meeting",
          guard: "quorumPresent",
          actions: "stampConvene",
        },
      },
    },
    in_meeting: {
      on: {
        record_attendance: { actions: "recordParticipant" },
        consensus_reached: { target: "reconciled" },
        disagree: {
          target: "recess_pending",
          guard: "recessIsAllowed",
          actions: "stampRecessStarted",
        },
        waive_recess: {
          target: "adjourned_recording",
          actions: "stampRecessWaived",
        },
      },
    },
    reconciled: {
      on: {
        record_attendance: { actions: "recordParticipant" },
        sign_agreement: {
          target: "adjourned_recording",
          actions: "stampUnsignedSignatures",
        },
      },
    },
    recess_pending: {
      on: {
        reconvene: { target: "in_meeting" },
        force_implementation: {
          target: "forced_implementation",
          actions: "stampForceImplementation",
        },
      },
    },
    adjourned_recording: {
      type: "parallel",
      on: {
        record_attendance: { actions: "recordParticipant" },
        record_meeting: { actions: "recordSpecialFactors" },
        sign: { actions: "applySign" },
        excuse: { actions: "applyExcuse" },
      },
      states: {
        factors: {
          initial: "incomplete",
          states: {
            incomplete: {
              always: { target: "complete", guard: "allFactorsMarked" },
            },
            complete: { type: "final" },
          },
        },
        signatures: {
          initial: "collecting",
          states: {
            collecting: {
              on: {
                signatures_complete: { target: "complete" },
              },
            },
            complete: { type: "final" },
          },
        },
      },
      onDone: {
        target: "finalized",
        actions: "stampFinalized",
      },
    },
    forced_implementation: {
      on: {
        finalize_forced: {
          target: "finalized",
          actions: "stampFinalized",
        },
      },
    },
    finalized: {
      initial: "locked",
      states: {
        locked: { type: "final" },
      },
    },
  },
});

/* ============================================================================
 * Display helpers
 * ========================================================================== */

import type { SnapshotFrom } from "xstate";
import type { MeetingState } from "../tables.js";

export type ARDSnapshot = SnapshotFrom<typeof ardLifecycleMachine>;

export function isTerminal(state: MeetingState): boolean {
  return state === "finalized_locked";
}

/** Collapse a parallel-region or compound state value into a dotted
 * string. parallel states collapse to the parent's name + a sorted
 * concat of region leaves; "finalized" + "locked" → "finalized_locked"
 * (matching the schema enum). */
export function currentStateOf(snapshot: ARDSnapshot): MeetingState {
  return stringifyValue(snapshot.value) as MeetingState;
}

function stringifyValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return "";
    if (entries.length === 1) {
      const first = entries[0];
      if (first === undefined) return "";
      const [key, child] = first;
      const childStr = stringifyValue(child);
      return childStr !== "" ? `${key}_${childStr}` : key;
    }
    // parallel state — the parent is unnamed at this level; the
    // caller of stringifyValue passes the full value, but the
    // top-level case has already produced "adjourned_recording" before
    // we get here. Concatenate region leaves alphabetically.
    const parts = entries.map(([_k, v]) => stringifyValue(v)).filter((s) => s !== "");
    return parts.sort().join(":");
  }
  return "";
}

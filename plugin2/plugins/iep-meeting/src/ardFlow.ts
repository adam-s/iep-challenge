// ARD lifecycle machine — the §300.322 IEP meeting workflow.
//
// Shape lifted from plugin/plugins/meetings/src/machines/ardLifecycle.ts.
// Two corrections from the prior plugin2 attempt: (1) the signature
// region is NOT a parallel sub-state here — signatures are collected
// on the IEP body (iep.signAsRole), which dispatches
// `signatures_complete` back to this parent once the last required
// signature lands; (2) context is seeded from the workflow row via
// hydrate() on the FIRST advance (and on the fast-forward of a seeded row
// that has no snapshot yet). NOTE: once a persisted snapshot exists, xstate
// restores context FROM THE SNAPSHOT and ignores hydrate()'s input — so
// requiredRoles / participants / timestamps are frozen at first-advance
// time, not re-read each advance. This is fine today because those fields
// are only ever mutated THROUGH the machine (record_attendance flows into
// the snapshot); it is a landmine for any future code that edits the
// workflow row out-of-band after the first advance. See defineFlow's
// hydrate() doc for the precedence detail.
//
// State graph (10 reachable values):
//
//   proposed                                           (initial)
//     send_notice              → notice_pending
//     waive_5_day_notice       → in_meeting
//     adopt_as_transferred     → active (§300.323(e))
//
//   notice_pending
//     convene_meeting [quorum] → in_meeting
//     record_attendance        → notice_pending (self)
//
//   in_meeting
//     consensus_reached        → reconciled
//     disagree [recessAllowed] → recess_pending
//     waive_recess             → adjourned_recording
//     record_attendance        → in_meeting (self)
//
//   reconciled
//     sign_agreement           → adjourned_recording
//
//   recess_pending
//     reconvene                → in_meeting
//     force_implementation     → forced_implementation
//
//   adjourned_recording
//     signatures_complete      → active (fired by sibling sig machine)
//
//   forced_implementation
//     finalize_forced          → active
//
//   active                                              (long-lived)
//     supersede                → superseded
//
//   superseded                                          (final)
import { assign, setup } from "xstate";
import type { ParticipantRecord, RequiredRole } from "@plugin/workflow";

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
  readonly supersededAt: string | undefined;
  readonly supersededByVersionId: string | undefined;
  readonly transferInAdoptedAt: string | undefined;
  readonly transferInPriorDistrict: string | undefined;
  readonly activePhysicalDanger: boolean;
  readonly expellableOffense: boolean;
  readonly requiredRoles: readonly RequiredRole[];
  readonly participants: readonly ParticipantRecord[];
}

export type ARDEvent =
  | { type: "send_notice"; at: string }
  | { type: "waive_5_day_notice"; at: string }
  | { type: "convene_meeting"; at: string }
  | { type: "record_attendance"; participant: ParticipantRecord }
  | { type: "consensus_reached" }
  | { type: "disagree"; startedAt: string; endsAt: string }
  | { type: "waive_recess"; at: string }
  | { type: "reconvene" }
  | { type: "force_implementation"; at: string }
  | { type: "sign_agreement"; at: string }
  | { type: "signatures_complete"; at: string }
  | { type: "finalize_forced"; at: string }
  | { type: "adopt_as_transferred"; at: string; priorDistrict: string }
  | { type: "supersede"; at: string; bySupersedingVersionId: string };

// Required-role quorum check (§300.321). Each required role must
// either have an attended-participant or an excused-with-agreement-on-
// file participant. Used by the `convene_meeting` guard.
function hasQuorum(ctx: ARDContext): boolean {
  const present = (p: ParticipantRecord): boolean =>
    Boolean(p.attendedAt) || Boolean(p.excused?.agreementOnFile);
  for (const role of ctx.requiredRoles) {
    const ok = ctx.participants.some(
      (p) => p.requiredRole === role && present(p),
    );
    if (!ok) return false;
  }
  return true;
}

// Recess window may be denied under two carve-outs (§300.530(b)/
// (g)): active physical danger and expellable offense both bypass
// the parent-disagreement recess.
function recessIsAllowed(ctx: ARDContext): boolean {
  return !ctx.activePhysicalDanger && !ctx.expellableOffense;
}

function upsertParticipant(
  list: readonly ParticipantRecord[],
  next: ParticipantRecord,
): readonly ParticipantRecord[] {
  return [...list.filter((p) => p.personId !== next.personId), next];
}

const scope = setup({
  types: {
    context: {} as ARDContext,
    events: {} as ARDEvent,
    input: {} as Partial<ARDContext>,
  },
  guards: {
    quorumPresent: ({ context }) => hasQuorum(context),
    recessIsAllowed: ({ context }) => recessIsAllowed(context),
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
      finalizedAt: ({ event, context }) => {
        if (event.type === "finalize_forced") return event.at;
        if (event.type === "signatures_complete") return event.at;
        return context.finalizedAt ?? new Date().toISOString();
      },
    }),
    stampAdoptAsTransferred: assign({
      transferInAdoptedAt: ({ event }) =>
        event.type === "adopt_as_transferred" ? event.at : undefined,
      transferInPriorDistrict: ({ event }) =>
        event.type === "adopt_as_transferred" ? event.priorDistrict : undefined,
      finalizedAt: ({ event, context }) =>
        event.type === "adopt_as_transferred"
          ? (context.finalizedAt ?? event.at)
          : context.finalizedAt,
    }),
    recordParticipant: assign({
      participants: ({ context, event }) =>
        event.type === "record_attendance"
          ? upsertParticipant(context.participants, event.participant)
          : context.participants,
    }),
    stampSupersede: assign({
      supersededAt: ({ event }) =>
        event.type === "supersede" ? event.at : undefined,
      supersededByVersionId: ({ event }) =>
        event.type === "supersede" ? event.bySupersedingVersionId : undefined,
    }),
  },
});

/** Qualified runtime machine id — `${pluginId}.${stateMachines mapKey}`.
 * The single source of truth; importers must not re-type the literal.
 * (mapKey stays `ardLifecycle` so the persisted id is unchanged.) */
export const ARD_MACHINE_ID = "iep-meeting.ardLifecycle";

export const ardFlowMachine = scope.createMachine({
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
      supersededAt: i.supersededAt,
      supersededByVersionId: i.supersededByVersionId,
      transferInAdoptedAt: i.transferInAdoptedAt,
      transferInPriorDistrict: i.transferInPriorDistrict,
      activePhysicalDanger: i.activePhysicalDanger ?? false,
      expellableOffense: i.expellableOffense ?? false,
      requiredRoles: i.requiredRoles ?? [],
      participants: i.participants ?? [],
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
        adopt_as_transferred: {
          target: "active",
          actions: "stampAdoptAsTransferred",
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
        sign_agreement: { target: "adjourned_recording" },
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
      on: {
        // iep.signAsRole fires signatures_complete back to this actor
        // when the last required signature lands on the IEP body.
        // Until then this state is waiting. Entry to adjourned_recording
        // provisions the signature slots via iep.openSigning.
        signatures_complete: {
          target: "active",
          actions: "stampFinalized",
        },
      },
    },
    forced_implementation: {
      on: {
        finalize_forced: { target: "active", actions: "stampFinalized" },
      },
    },
    active: {
      on: {
        supersede: { target: "superseded", actions: "stampSupersede" },
      },
    },
    superseded: { type: "final" },
  },
});

export { currentStateOf } from "@plugin/runtime";

export type ARDState =
  | "proposed"
  | "notice_pending"
  | "in_meeting"
  | "reconciled"
  | "recess_pending"
  | "adjourned_recording"
  | "forced_implementation"
  | "active"
  | "superseded";

export function isTerminal(state: string): boolean {
  return state === "superseded";
}

export function isInEffect(state: string): boolean {
  return state === "active";
}

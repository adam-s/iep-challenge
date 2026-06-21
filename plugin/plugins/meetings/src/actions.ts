/**
 * Server actions for plugin-meetings.
 *
 * Twelve actions covering the meeting lifecycle. Each action:
 *   - validates input
 *   - emits a paired audit event via ctx.auditor.createEvent
 *   - mutates the in-memory store
 *   - for state-changing actions: uses ctx.stateMachines's
 *     createOrRestore + sendAndPersist (D-0026) to advance + persist
 *     the relevant actor
 *
 * Cross-plugin event fanout (e.g. meetings.adjourned →
 * messages.ingestEvent) goes through ctx.actions.run with an explicit
 * `meetings-bridge` actor so the audit trail distinguishes
 * user-initiated calls from the bridge's downstream invocations.
 *
 * Lifecycle coverage:
 *   createMeeting        — new ARD row (proposed)
 *   invite               — add a required-role participant
 *   sendNotice           — proposed → notice_pending
 *   waiveNotice          — proposed → in_meeting
 *   recordAttendance     — stamp participant attendedAt (any state)
 *   conveneMeeting       — notice_pending → in_meeting (quorum gate)
 *   reachConsensus       — in_meeting → reconciled
 *   adjournMeeting       — reconciled → adjourned_recording
 *   considerFactor       — record one special factor
 *   recordSignature      — sign one participant (signature ceremony)
 *
 * (PWN, consent, safeguards actions land in 5.6b; this iteration
 * focuses on the parent ARD lifecycle.)
 */
import {
  defineServerAction,
  identityApiRef,
  type ActionRef,
  type PluginCrossActionContext,
  type PluginRealtimeContext,
  type PluginStateMachineContext,
  type PolicyRef,
  type TargetShape,
} from "@plugin/core";

/**
 * Tranche H.1 transitional posture. Only `adjournMeeting` ships
 * with a named policy in this iteration; the remaining 19 actions
 * declare themselves open with this reason and convert in H.6.
 * The framework's per-iteration cycle requires the field; this is
 * the documented placeholder while the rest of meetings catches up.
 */
const OPEN_H1: PolicyRef = {
  kind: "open",
  reason: "H.1 in-flight — policy lands in H.6 meetings migration",
};
const MEETING_TARGET: TargetShape = { meetingId: "string" };

/**
 * Iter 10 (IEP product loop): target shape for actions promoted to
 * CASE_MANAGES-gated policies. The policy expression references
 * `$target.studentId`; since the action input only carries
 * `meetingId`, the `normalize` function projects studentId from the
 * meeting record. See `normalizeMeetingTargetWithStudent` below.
 */
const MEETING_PLUS_STUDENT_TARGET: TargetShape = {
  meetingId: "string",
  studentId: "string",
};

/**
 * Normalize a meeting-id input → `{ meetingId, studentId }` target
 * by reading the meeting record. Used by actions whose policy needs
 * to reach the student (CASE_MANAGES, TEACHES, IS_STUDENT, etc.)
 * but whose input contract only carries the meetingId.
 *
 * If the meeting doesn't exist, throws — the registry catches the
 * throw and turns it into a `normalize: ...` denial without ever
 * running the handler. This is the documented contract from the
 * normalize stage.
 */
async function normalizeMeetingTargetWithStudent<
  I extends { readonly meetingId: string },
>(input: I): Promise<Readonly<Record<string, unknown>>> {
  const store = getMeetingsStore();
  const meeting = store.getMeeting(input.meetingId);
  if (meeting === undefined) {
    throw new Error(`meeting "${input.meetingId}" not found`);
  }
  return { meetingId: input.meetingId, studentId: meeting.studentId };
}
import {
  addCaseManagershipActionRef,
  addStudentActionRef,
  addStudentPersonaLinkActionRef,
  addTeacherAssignmentActionRef,
  adjournMeetingActionRef,
  conveneMeetingActionRef,
  considerFactorActionRef,
  createMeetingActionRef,
  inviteActionRef,
  reachConsensusActionRef,
  recordAttendanceActionRef,
  recordDecisionActionRef,
  recordSignatureActionRef,
  scheduleMeetingActionRef,
  sendNoticeActionRef,
  waiveNoticeActionRef,
} from "./apiRefs.js";
import { getMeetingsStore } from "./store.js";
import type {
  AddRelationshipInput,
  AddRelationshipOutput,
  AddStudentInput,
  AddStudentOutput,
  RecordDecisionInput,
  RecordDecisionOutput,
  ScheduleMeetingInput,
  ScheduleMeetingOutput,
} from "./apiRefs.js";
import type {
  AgreementPosture,
  MeetingState,
  RequiredRole,
} from "./tables.js";
import { currentStateOf } from "./machines/ardLifecycle.js";
import type { ARDEvent, ARDSnapshot } from "./machines/ardLifecycle.js";

/** Actor name used when the meetings plugin bridges a domain event
 * into messages.ingestEvent. Keeps the bridge's audit attribution
 * distinct from the user that triggered the outer meetings action. */
const BRIDGE_ACTOR = "meetings-bridge";

/** Fan out a meetings domain event into plugin-messages via the
 * cross-action surface + the realtime bus.
 *
 * Two parallel channels:
 *   1. messages.ingestEvent — drives the cross-plugin audit + thread
 *      lifecycle (long-lived, server-side).
 *   2. realtime bus (`meetings.event`) — feeds the SSE bridge so
 *      browser tabs subscribed via useRealtimeRefresh see the
 *      handoff land in real time (iter 30).
 *
 * Both are fire-and-forget; the outer action's success doesn't
 * gate on either fan-out. */
function publishMeetingsEvent(
  actions: PluginCrossActionContext,
  realtime: PluginRealtimeContext | undefined,
  eventType: string,
  payload: Record<string, unknown>,
): void {
  void actions
    .run(
      "messages.ingestEvent",
      { eventType, payload },
      { actor: BRIDGE_ACTOR },
    )
    .catch((err) => {
      // Surface routing failures via the host's stderr so PR review
      // sees them; an unhandled promise rejection here would crash
      // the dev server.
      console.error(
        `[meetings-bridge] ingestEvent for "${eventType}" failed:`,
        err,
      );
    });
  // Iter 30: realtime bus fan-out. The host bridges the bus to SSE
  // so client surfaces pick up the event within one RTT of publish.
  if (realtime !== undefined) {
    try {
      const meetingId = String(payload["meetingId"] ?? "");
      const actor = String(payload["actor"] ?? "system");
      realtime.publish("meetings.event", {
        eventType,
        meetingId,
        actor,
        at: new Date().toISOString(),
        ...(typeof payload["studentId"] === "string"
          ? { studentId: payload["studentId"] }
          : {}),
        extra: payload,
      });
    } catch (err) {
      console.error(
        `[meetings-realtime] publish for "${eventType}" failed:`,
        err,
      );
    }
  }
}

function requireString(raw: unknown, field: string, ctx: string): string {
  if (typeof raw !== "string" || raw.length === 0) {
    throw new Error(`${ctx}: input.${field} must be a non-empty string`);
  }
  return raw;
}

/** Advance the ARD machine for one meeting, persisting per D-0026.
 *
 * On first call (no saved snapshot), hydrates the actor's context
 * from the meeting row: requiredRoles + the existing timestamps.
 * Subsequent calls restore from the saved snapshot and ignore input.
 */
async function advanceArd(
  stateMachines: PluginStateMachineContext,
  meetingId: string,
  event: ARDEvent,
): Promise<MeetingState> {
  const store = getMeetingsStore();
  const meeting = store.getMeeting(meetingId);
  if (meeting === undefined) {
    throw new Error(`meeting not found: ${meetingId}`);
  }
  const seedInput = {
    requiredRoles: meeting.requiredRoles,
    scheduledAt: meeting.scheduledAt ?? undefined,
    heldAt: meeting.heldAt ?? undefined,
    noticeSentAt: meeting.noticeSentAt ?? undefined,
    recessStartedAt: meeting.recessStartedAt ?? undefined,
    recessEndsAt: meeting.recessEndsAt ?? undefined,
    finalizedAt: meeting.finalizedAt ?? undefined,
    knownFactorIds: [],
    gateBypass: { quorum: false, recording: false, factors: false },
  };
  const actor = await stateMachines.createOrRestore(
    "meetings.ardLifecycle",
    meetingId,
    store.ardSnapshots,
    seedInput,
  );
  await stateMachines.sendAndPersist(
    actor,
    event,
    meetingId,
    store.ardSnapshots,
  );
  const next = currentStateOf(actor.getSnapshot() as ARDSnapshot);
  // Iter 25: mirror the ARD context's timestamps to the store row.
  // Before this, sendNotice/conveneMeeting/etc. advanced the actor's
  // context (with `at` stamps) but only the `state` field made it
  // back to the listable projection — so the compliance dashboard's
  // "notice overdue" tally was counting every meeting that had
  // moved past `proposed` because the row's noticeSentAt was still
  // null. Same pattern recordAttendance + recordSignature use for
  // their per-row mirrors; this is the meeting-level equivalent.
  const ctx = actor.getSnapshot().context as {
    noticeSentAt?: string;
    heldAt?: string;
    recessStartedAt?: string;
    recessEndsAt?: string;
    finalizedAt?: string;
  };
  const patch: Record<string, string | null> = { state: next };
  if (ctx.noticeSentAt !== undefined) patch["noticeSentAt"] = ctx.noticeSentAt;
  if (ctx.heldAt !== undefined) patch["heldAt"] = ctx.heldAt;
  if (ctx.recessStartedAt !== undefined)
    patch["recessStartedAt"] = ctx.recessStartedAt;
  if (ctx.recessEndsAt !== undefined)
    patch["recessEndsAt"] = ctx.recessEndsAt;
  if (ctx.finalizedAt !== undefined) patch["finalizedAt"] = ctx.finalizedAt;
  store.updateMeeting(meetingId, patch as Partial<typeof meeting>);
  return next;
}

/* ============================================================================
 * createMeeting
 * ========================================================================== */

export interface CreateMeetingInput {
  readonly studentId: string;
  readonly requiredRoles: readonly RequiredRole[];
  readonly organizerPersonId?: string;
  readonly scheduledAt?: string;
}

export interface CreateMeetingOutput {
  readonly meetingId: string;
  readonly studentId: string;
  readonly state: MeetingState;
  readonly createdAt: string;
}

export const createMeeting = defineServerAction({
  name: "createMeeting",
  ref: createMeetingActionRef,
  policy: OPEN_H1,
  targetShape: { studentId: "string" },
  validateInput(raw): CreateMeetingInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("createMeeting: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    const studentId = requireString(r.studentId, "studentId", "createMeeting");
    if (!Array.isArray(r.requiredRoles) || r.requiredRoles.length === 0) {
      throw new Error(
        "createMeeting: input.requiredRoles must be a non-empty array",
      );
    }
    const requiredRoles = r.requiredRoles.map((role, i) =>
      requireString(role, `requiredRoles[${String(i)}]`, "createMeeting"),
    ) as RequiredRole[];
    const organizer =
      typeof r.organizerPersonId === "string" && r.organizerPersonId.length > 0
        ? r.organizerPersonId
        : undefined;
    const scheduledAt =
      typeof r.scheduledAt === "string" ? r.scheduledAt : undefined;
    return {
      studentId,
      requiredRoles,
      ...(organizer !== undefined ? { organizerPersonId: organizer } : {}),
      ...(scheduledAt !== undefined ? { scheduledAt } : {}),
    };
  },
  async handler(input, ctx) {
    // Pre-generate the meetingId so the createEvent meta can carry
    // it — the host's audit-wrapper indexes the per-meeting audit
    // projection off begin records, which need meetingId in meta.
    const meetingId = `meet_${crypto.randomUUID()}`;
    const evt = ctx.auditor.createEvent({
      eventId: "meetings.created",
      severityLevel: "medium",
      meta: {
        meetingId,
        studentId: input.studentId,
        roleCount: input.requiredRoles.length,
      },
    });
    try {
      const store = getMeetingsStore();
      const createdAt = new Date().toISOString();
      store.createMeeting({
        id: meetingId,
        studentId: input.studentId,
        state: "proposed",
        scheduledAt: input.scheduledAt ?? null,
        heldAt: null,
        noticeSentAt: null,
        noticeWaiverSignedAt: null,
        recessStartedAt: null,
        recessEndsAt: null,
        finalizedAt: null,
        requiredRoles: input.requiredRoles,
        organizerPersonId: input.organizerPersonId ?? null,
        createdAt,
      });
      const out: CreateMeetingOutput = {
        meetingId,
        studentId: input.studentId,
        state: "proposed",
        createdAt,
      };
      publishMeetingsEvent(ctx.actions, ctx.realtime, "meeting.created", {
        meetingId,
        studentId: input.studentId,
        createdAt,
        createdBy: ctx.actor,
      });
      await evt.success({ meetingId });
      return out;
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

/* ============================================================================
 * addStudent — admin provisioning (iter 72)
 * ========================================================================== */

/**
 * Add a brand-new student + the first parent/guardian link in one
 * atomic write. D-0051: every IEP student MUST have at least one
 * family member of record (§300.300 / §300.322); the system refuses
 * to reach a state where a student exists with zero parents.
 *
 * The handler enforces a defense-in-depth admin gate inline — like
 * directory.addPerson it resolves identityApiRef via the per-call
 * ctx.api seam (D-0048; identityApiRef is host-registered, so
 * declared in optionalConsumes:[]). The page-level admin gate is
 * the primary defense; this one is the floor.
 */
const ADMIN_GATE_OPEN: PolicyRef = {
  kind: "open",
  reason:
    "iter 72 — admin-only check inline in handler. Same posture as " +
    "directory.addPerson; promote both at once when a third caller " +
    "needs the gate.",
};

export const addStudent = defineServerAction({
  name: "addStudent",
  ref: addStudentActionRef,
  policy: ADMIN_GATE_OPEN,
  targetShape: {},
  validateInput(raw): AddStudentInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("addStudent: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    const id = requireString(r.id, "id", "addStudent");
    const firstName = requireString(r.firstName, "firstName", "addStudent");
    const lastName = requireString(r.lastName, "lastName", "addStudent");
    const dateOfBirth = requireString(
      r.dateOfBirth,
      "dateOfBirth",
      "addStudent",
    );
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
      throw new Error(
        "addStudent: input.dateOfBirth must be an ISO date (YYYY-MM-DD)",
      );
    }
    const homeLanguage = requireString(
      r.homeLanguage,
      "homeLanguage",
      "addStudent",
    );
    const guardianPersonId = requireString(
      r.guardianPersonId,
      "guardianPersonId",
      "addStudent",
    );
    const grade =
      typeof r.grade === "string" && r.grade.length > 0 ? r.grade : null;
    return {
      id,
      firstName,
      lastName,
      dateOfBirth,
      grade,
      homeLanguage,
      guardianPersonId,
    };
  },
  async handler(input, ctx): Promise<AddStudentOutput> {
    const identity = ctx.api.getOptional(identityApiRef);
    if (identity === undefined) {
      throw new Error(
        "addStudent: identity api not registered; cannot verify admin",
      );
    }
    const persona = await identity.getActivePersona();
    if (persona?.kind !== "administrator") {
      throw new Error(
        "addStudent: only administrators may add new students",
      );
    }

    // Membership id has a tiny random tail so two admins adding
    // their first guardian for the same person can't collide.
    const tail = crypto.randomUUID().slice(0, 8);
    const guardianMembershipId = `fam-${input.id}-${tail}`;
    const createdAt = new Date().toISOString();

    const evt = ctx.auditor.createEvent({
      eventId: "meetings.student_added",
      severityLevel: "medium",
      meta: {
        studentId: input.id,
        guardianPersonId: input.guardianPersonId,
        byActor: ctx.actor,
      },
    });
    try {
      const store = getMeetingsStore();
      store.addStudentWithFirstGuardian({
        student: {
          id: input.id,
          firstName: input.firstName,
          lastName: input.lastName,
          dateOfBirth: input.dateOfBirth,
          grade: input.grade,
          homeLanguage: input.homeLanguage,
          fieCompletedOn: null,
        },
        guardianMembershipId,
        guardianPersonId: input.guardianPersonId,
        guardianLinkStartAt: createdAt,
      });
      const out: AddStudentOutput = {
        studentId: input.id,
        guardianMembershipId,
        createdAt,
      };
      await evt.success({
        studentId: input.id,
        guardianMembershipId,
      });
      return out;
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

/* ============================================================================
 * Relationship-link actions — admin provisioning (iter 73)
 *
 * Three actions, one shape:
 *   addCaseManagership    — CASE_MANAGES predicate
 *   addTeacherAssignment  — TEACHES predicate
 *   addStudentPersonaLink — IS_STUDENT predicate
 *
 * Same defense-in-depth admin gate as addStudent; same audit envelope.
 * Family link (PARENTS) is already covered by addStudent (atomic
 * student + first guardian; D-0051).
 * ========================================================================== */

interface AddRelationshipSpec {
  readonly actionName: string;
  readonly ref: ActionRef<AddRelationshipInput, AddRelationshipOutput>;
  readonly eventId: string;
  readonly idPrefix: string;
  readonly storeWrite: (input: {
    readonly id: string;
    readonly personId: string;
    readonly studentId: string;
    readonly startAt?: string;
  }) => void;
  readonly humanLabel: string;
}

function defineAddRelationshipAction(spec: AddRelationshipSpec) {
  return defineServerAction({
    name: spec.actionName,
    ref: spec.ref,
    policy: ADMIN_GATE_OPEN,
    targetShape: {},
    validateInput(raw): AddRelationshipInput {
      if (typeof raw !== "object" || raw === null) {
        throw new Error(`${spec.actionName}: input must be an object`);
      }
      const r = raw as Record<string, unknown>;
      return {
        personId: requireString(r.personId, "personId", spec.actionName),
        studentId: requireString(r.studentId, "studentId", spec.actionName),
      };
    },
    async handler(input, ctx): Promise<AddRelationshipOutput> {
      const identity = ctx.api.getOptional(identityApiRef);
      if (identity === undefined) {
        throw new Error(
          `${spec.actionName}: identity api not registered; cannot verify admin`,
        );
      }
      const persona = await identity.getActivePersona();
      if (persona?.kind !== "administrator") {
        throw new Error(
          `${spec.actionName}: only administrators may ${spec.humanLabel}`,
        );
      }
      // Cross-existence checks: the relationship is meaningless if
      // either end is missing. Refuse early with a clear message
      // rather than letting a foreign-key violation surface as a
      // generic SQL error.
      const store = getMeetingsStore();
      if (store.getStudent(input.studentId) === undefined) {
        throw new Error(
          `${spec.actionName}: student "${input.studentId}" does not exist; add via /admin/students first`,
        );
      }
      const tail = crypto.randomUUID().slice(0, 8);
      const id = `${spec.idPrefix}-${input.studentId}-${tail}`;
      const startAt = new Date().toISOString();
      const evt = ctx.auditor.createEvent({
        eventId: spec.eventId,
        severityLevel: "low",
        meta: {
          id,
          personId: input.personId,
          studentId: input.studentId,
          byActor: ctx.actor,
        },
      });
      try {
        spec.storeWrite({
          id,
          personId: input.personId,
          studentId: input.studentId,
          startAt,
        });
        const out: AddRelationshipOutput = {
          id,
          personId: input.personId,
          studentId: input.studentId,
          startAt,
        };
        await evt.success({ ...out });
        return out;
      } catch (err) {
        await evt.fail(err);
        throw err;
      }
    },
  });
}

export const addCaseManagership = defineAddRelationshipAction({
  actionName: "addCaseManagership",
  ref: addCaseManagershipActionRef,
  eventId: "meetings.case_managership_added",
  idPrefix: "cm",
  humanLabel: "assign case managers",
  storeWrite: (input) => getMeetingsStore().addCaseManagership(input),
});

export const addTeacherAssignment = defineAddRelationshipAction({
  actionName: "addTeacherAssignment",
  ref: addTeacherAssignmentActionRef,
  eventId: "meetings.teacher_assignment_added",
  idPrefix: "ta",
  humanLabel: "assign teachers",
  storeWrite: (input) => getMeetingsStore().addTeacherAssignment(input),
});

export const addStudentPersonaLink = defineAddRelationshipAction({
  actionName: "addStudentPersonaLink",
  ref: addStudentPersonaLinkActionRef,
  eventId: "meetings.student_persona_linked",
  idPrefix: "sp",
  humanLabel: "link student personas",
  storeWrite: (input) => getMeetingsStore().addStudentPersonaLink(input),
});

/* ============================================================================
 * invite
 * ========================================================================== */

export interface InviteInput {
  readonly meetingId: string;
  readonly personId: string;
  readonly requiredRole: RequiredRole;
}

export interface InviteOutput {
  readonly participantId: string;
  readonly meetingId: string;
  readonly personId: string;
}

export const invite = defineServerAction({
  name: "invite",
  ref: inviteActionRef,
  // Iter 10 (IEP product loop): promoted from OPEN_H1 to a
  // CASE_MANAGES-gated named policy. Only personas with a
  // meetings.CASE_MANAGES edge to the target student can invite
  // participants. The policy expression lives in
  // plugins/meetings/src/index.ts accessControl.policies; this
  // string id MUST match the qualified action name "meetings.invite"
  // (boot-time graph validator enforces).
  policy: "meetings.invite",
  targetShape: MEETING_PLUS_STUDENT_TARGET,
  normalize: normalizeMeetingTargetWithStudent,
  validateInput(raw): InviteInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("invite: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    return {
      meetingId: requireString(r.meetingId, "meetingId", "invite"),
      personId: requireString(r.personId, "personId", "invite"),
      requiredRole: requireString(
        r.requiredRole,
        "requiredRole",
        "invite",
      ) as RequiredRole,
    };
  },
  async handler(input, ctx) {
    const evt = ctx.auditor.createEvent({
      eventId: "meetings.participant_invited",
      severityLevel: "low",
      meta: {
        meetingId: input.meetingId,
        requiredRole: input.requiredRole,
      },
    });
    try {
      const store = getMeetingsStore();
      const participantId = `part_${crypto.randomUUID()}`;
      store.addParticipant({
        id: participantId,
        meetingId: input.meetingId,
        personId: input.personId,
        requiredRole: input.requiredRole,
        attendedAt: null,
        signatureAt: null,
        agreement: null,
      });
      const out: InviteOutput = {
        participantId,
        meetingId: input.meetingId,
        personId: input.personId,
      };
      await evt.success({ participantId });
      return out;
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

/* ============================================================================
 * sendNotice + waiveNotice + conveneMeeting + reachConsensus + adjournMeeting
 * ========================================================================== */

export interface MeetingActionInput {
  readonly meetingId: string;
}

export interface MeetingStateChangedOutput {
  readonly meetingId: string;
  readonly state: MeetingState;
  readonly at: string;
}

function makeMeetingTransitionAction(opts: {
  name: string;
  ref: ActionRef<MeetingActionInput, MeetingStateChangedOutput>;
  eventId: string;
  /** When set, publish this cross-plugin event type on successful
   * transition so downstream subscribers (plugin-messages's ingester
   * etc.) can react. The payload always carries meetingId + state +
   * at + actor. */
  publishEventType?: string;
  buildEvent: (at: string) => ARDEvent;
  /**
   * Iter 10: opt-in named-policy gating for transitions promoted as
   * part of a UI iteration. When set, the policy is the action's
   * named policy (string id matching the qualified action name) and
   * the target is `{ meetingId, studentId }` resolved via
   * `normalizeMeetingTargetWithStudent`. When omitted (default for
   * not-yet-promoted transitions), the action stays OPEN_H1.
   */
  promotedPolicy?: string;
}) {
  return defineServerAction<MeetingActionInput, MeetingStateChangedOutput>({
    name: opts.name,
    ref: opts.ref,
    policy: opts.promotedPolicy ?? OPEN_H1,
    targetShape:
      opts.promotedPolicy !== undefined
        ? MEETING_PLUS_STUDENT_TARGET
        : MEETING_TARGET,
    ...(opts.promotedPolicy !== undefined
      ? { normalize: normalizeMeetingTargetWithStudent }
      : {}),
    validateInput(raw): MeetingActionInput {
      if (typeof raw !== "object" || raw === null) {
        throw new Error(`${opts.name}: input must be an object`);
      }
      const r = raw as Record<string, unknown>;
      return { meetingId: requireString(r.meetingId, "meetingId", opts.name) };
    },
    async handler(input, ctx): Promise<MeetingStateChangedOutput> {
      const at = new Date().toISOString();
      const evt = ctx.auditor.createEvent({
        eventId: opts.eventId,
        severityLevel: "medium",
        meta: { meetingId: input.meetingId },
      });
      try {
        const state = await advanceArd(
          ctx.stateMachines,
          input.meetingId,
          opts.buildEvent(at)
        );
        if (opts.publishEventType !== undefined) {
          publishMeetingsEvent(ctx.actions, ctx.realtime, opts.publishEventType, {
            meetingId: input.meetingId,
            state,
            at,
            actor: ctx.actor,
          });
        }
        await evt.success({ state });
        return { meetingId: input.meetingId, state, at };
      } catch (err) {
        await evt.fail(err);
        throw err;
      }
    },
  });
}

export const sendNotice = makeMeetingTransitionAction({
  name: "sendNotice",
  ref: sendNoticeActionRef,
  eventId: "meetings.notice_sent",
  publishEventType: "meeting.notice_sent",
  buildEvent: (at) => ({ type: "send_notice", at }),
  // Iter 10 (IEP product loop): promoted to CASE_MANAGES-gated
  // named policy. Only the student's case manager can send the
  // 5-day notice on a meeting.
  promotedPolicy: "meetings.sendNotice",
});

export const waiveNotice = makeMeetingTransitionAction({
  name: "waiveNotice",
  ref: waiveNoticeActionRef,
  eventId: "meetings.notice_waived",
  publishEventType: "meeting.notice_waived",
  buildEvent: (at) => ({ type: "waive_5_day_notice", at }),
});

export const conveneMeeting = makeMeetingTransitionAction({
  name: "conveneMeeting",
  ref: conveneMeetingActionRef,
  eventId: "meetings.convened",
  publishEventType: "meeting.convened",
  buildEvent: (at) => ({ type: "convene_meeting", at }),
});

/**
 * Iter 14: required PWN field ids the auto-draft populates. Pinned
 * to match `REQUIRED_FIELDS` in PwnPage so the auto-drafted snapshot
 * is immediately renderable. The IDEA §300.503(b) baseline is
 * (a) nature of action, (b) explanation/rationale, (c) other
 * options considered.
 */
const AUTO_DRAFT_PWN_FIELDS = [
  "nature",
  "rationale",
  "options_considered",
] as const;

/**
 * Iter 14: build initial PWN field values from the meeting's
 * recorded decisions by grouping on the composer's topic chip:
 *   - "proposed action" → nature
 *   - "explanation"     → rationale
 *   - "other options"   → options_considered
 *   - "team note" + others → ignored (not legally required in PWN)
 *
 * Multiple decisions in the same bucket are joined with a blank
 * line so the CM can see each contribution as a paragraph in the
 * draft. Empty buckets get an empty string so the saved snapshot
 * still has the field key (PwnPage renders the placeholder when
 * empty).
 */
function buildPwnFieldsFromDecisions(
  decisions: readonly { readonly body: string; readonly topic: string | null }[],
): Record<string, string> {
  const buckets: Record<string, string[]> = {
    nature: [],
    rationale: [],
    options_considered: [],
  };
  for (const d of decisions) {
    switch (d.topic) {
      case "proposed action":
        buckets.nature?.push(d.body);
        break;
      case "explanation":
        buckets.rationale?.push(d.body);
        break;
      case "other options":
        buckets.options_considered?.push(d.body);
        break;
      // "team note" + untagged: not surfaced in the PWN draft.
    }
  }
  return {
    nature: (buckets.nature ?? []).join("\n\n"),
    rationale: (buckets.rationale ?? []).join("\n\n"),
    options_considered: (buckets.options_considered ?? []).join("\n\n"),
  };
}

export const reachConsensus = defineServerAction({
  name: "reachConsensus",
  ref: reachConsensusActionRef,
  // Iter 14 (IEP product loop): promoted from OPEN_H1 to a
  // CASE_MANAGES-gated named policy. Reaching consensus stamps the
  // meeting state + triggers the PWN auto-draft from the decision
  // stream; both are case-manager moves.
  policy: "meetings.reachConsensus",
  targetShape: MEETING_PLUS_STUDENT_TARGET,
  normalize: normalizeMeetingTargetWithStudent,
  validateInput(raw): MeetingActionInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("reachConsensus: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    return {
      meetingId: requireString(r.meetingId, "meetingId", "reachConsensus"),
    };
  },
  async handler(input, ctx) {
    const at = new Date().toISOString();
    const evt = ctx.auditor.createEvent({
      eventId: "meetings.consensus_reached",
      severityLevel: "medium",
      meta: { meetingId: input.meetingId },
    });
    try {
      const state = await advanceArd(ctx.stateMachines, input.meetingId, {
        type: "consensus_reached",
      });
      // Iter 14: auto-draft a PWN from the recorded decisions if one
      // doesn't exist yet. The bridge actor attribution distinguishes
      // "the CM clicked reachConsensus" from "the consensus event
      // auto-drafted a PWN" in the audit trail. Fire-and-forget — a
      // downstream draftPwn failure doesn't reverse the consensus
      // transition (the CM can manually draft if needed).
      const store = getMeetingsStore();
      if (store.listPwns(input.meetingId).length === 0) {
        const decisions = store.listDecisions(input.meetingId);
        const initialFields = buildPwnFieldsFromDecisions(decisions);
        void ctx.actions
          .run(
            "meetings.draftPwn",
            {
              meetingId: input.meetingId,
              requiredFields: AUTO_DRAFT_PWN_FIELDS,
              initialFields,
            },
            { actor: BRIDGE_ACTOR },
          )
          .catch((err) => {
            console.error(
              `[meetings-bridge] auto-draftPwn for meeting "${input.meetingId}" failed:`,
              err,
            );
          });
      }
      publishMeetingsEvent(ctx.actions, ctx.realtime, "meeting.consensus_reached", {
        meetingId: input.meetingId,
        state,
        at,
        actor: ctx.actor,
      });
      await evt.success({ state });
      return { meetingId: input.meetingId, state, at };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

export const adjournMeeting = defineServerAction({
  name: "adjournMeeting",
  ref: adjournMeetingActionRef,
  // First named policy under the H.1 architecture: only the
  // meeting's organizer may adjourn. Backed by the ORGANIZES
  // predicate + the meetings_meetings projection contributed
  // below in `contributes.accessControl`.
  policy: "meetings.adjournMeeting",
  targetShape: MEETING_TARGET,
  validateInput(raw) {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("adjournMeeting: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    return {
      meetingId: requireString(r.meetingId, "meetingId", "adjournMeeting"),
    };
  },
  async handler(input, ctx) {
    const at = new Date().toISOString();
    const evt = ctx.auditor.createEvent({
      eventId: "meetings.adjourned",
      severityLevel: "medium",
      meta: { meetingId: input.meetingId },
    });
    try {
      const state = await advanceArd(ctx.stateMachines, input.meetingId, {
        type: "sign_agreement",
        at,
      });
      await evt.success({ state });
      return { meetingId: input.meetingId, state, at };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

/* ============================================================================
 * recordAttendance
 * ========================================================================== */

export interface RecordAttendanceInput {
  readonly meetingId: string;
  readonly personId: string;
  readonly requiredRole: RequiredRole;
}

export interface RecordAttendanceOutput {
  readonly meetingId: string;
  readonly personId: string;
  readonly attendedAt: string;
}

export const recordAttendance = defineServerAction({
  name: "recordAttendance",
  ref: recordAttendanceActionRef,
  policy: OPEN_H1,
  targetShape: MEETING_TARGET,
  validateInput(raw): RecordAttendanceInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("recordAttendance: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    return {
      meetingId: requireString(r.meetingId, "meetingId", "recordAttendance"),
      personId: requireString(r.personId, "personId", "recordAttendance"),
      requiredRole: requireString(
        r.requiredRole,
        "requiredRole",
        "recordAttendance"
      ) as RequiredRole,
    };
  },
  async handler(input, ctx) {
    const attendedAt = new Date().toISOString();
    const evt = ctx.auditor.createEvent({
      eventId: "meetings.attendance_recorded",
      severityLevel: "low",
      meta: { meetingId: input.meetingId, personId: input.personId },
    });
    try {
      await advanceArd(ctx.stateMachines, input.meetingId, {
        type: "record_attendance",
        participant: {
          personId: input.personId,
          requiredRole: input.requiredRole,
          attendedAt,
        },
      });
      // Sync the per-meeting participant row so /meetings/[id]
      // attendance UI reflects the stamp. The actor's context
      // is the source of truth, but the participant row is the
      // listable projection.
      const store = getMeetingsStore();
      const existing = store.findParticipant(
        input.meetingId,
        input.personId
      );
      if (existing !== undefined) {
        store.updateParticipant(existing.id, { attendedAt });
      }
      const out: RecordAttendanceOutput = {
        meetingId: input.meetingId,
        personId: input.personId,
        attendedAt,
      };
      await evt.success({ personId: input.personId });
      return out;
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

/* ============================================================================
 * recordSignature — sign one participant inside adjourned_recording
 * ========================================================================== */

export interface RecordSignatureInput {
  readonly meetingId: string;
  readonly personId: string;
  readonly agreement: AgreementPosture;
}

export interface RecordSignatureOutput {
  readonly meetingId: string;
  readonly personId: string;
  readonly agreement: AgreementPosture;
  readonly at: string;
}

export const recordSignature = defineServerAction({
  name: "recordSignature",
  ref: recordSignatureActionRef,
  // Iter 18.5 (IEP product loop): promoted via H.2 combinators.
  // Any of {CASE_MANAGES, PARENTS, TEACHES, ORGANIZES} edge to the
  // student satisfies — the CM leads the ceremony, the parent
  // signs their own row, and the LEA rep (organizer of the
  // meeting) can stamp the LEA row. The UI further filters by
  // role-self-match; the policy is the auth floor.
  policy: "meetings.recordSignature",
  targetShape: MEETING_PLUS_STUDENT_TARGET,
  normalize: normalizeMeetingTargetWithStudent,
  validateInput(raw): RecordSignatureInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("recordSignature: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    return {
      meetingId: requireString(r.meetingId, "meetingId", "recordSignature"),
      personId: requireString(r.personId, "personId", "recordSignature"),
      agreement: requireString(
        r.agreement,
        "agreement",
        "recordSignature"
      ) as AgreementPosture,
    };
  },
  async handler(input, ctx) {
    const at = new Date().toISOString();
    const evt = ctx.auditor.createEvent({
      eventId: "meetings.signature_recorded",
      severityLevel: "medium",
      meta: {
        meetingId: input.meetingId,
        personId: input.personId,
        agreement: input.agreement,
      },
    });
    try {
      await advanceArd(ctx.stateMachines, input.meetingId, {
        type: "sign",
        personId: input.personId,
        at,
        agreement: input.agreement,
      });
      // Iter 18: sync the participant row's signatureAt so the
      // signatures UI can render the stamp (the actor's context is
      // the source of truth, but the row is the listable projection
      // — same pattern recordAttendance uses for attendedAt).
      const store = getMeetingsStore();
      const existing = store.findParticipant(
        input.meetingId,
        input.personId,
      );
      if (existing !== undefined) {
        store.updateParticipant(existing.id, {
          signatureAt: at,
          agreement: input.agreement,
        });
      }
      const out: RecordSignatureOutput = {
        meetingId: input.meetingId,
        personId: input.personId,
        agreement: input.agreement,
        at,
      };
      await evt.success({ personId: input.personId });
      return out;
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

/* ============================================================================
 * considerFactor
 * ========================================================================== */

export interface ConsiderFactorInput {
  readonly meetingId: string;
  readonly factorId: string;
  readonly considered: boolean;
}

export interface ConsiderFactorOutput {
  readonly meetingId: string;
  readonly factorId: string;
  readonly considered: boolean;
}

export const considerFactor = defineServerAction({
  name: "considerFactor",
  ref: considerFactorActionRef,
  policy: OPEN_H1,
  targetShape: MEETING_TARGET,
  validateInput(raw): ConsiderFactorInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("considerFactor: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    if (typeof r.considered !== "boolean") {
      throw new Error("considerFactor: input.considered must be boolean");
    }
    return {
      meetingId: requireString(r.meetingId, "meetingId", "considerFactor"),
      factorId: requireString(r.factorId, "factorId", "considerFactor"),
      considered: r.considered,
    };
  },
  async handler(input, ctx) {
    const evt = ctx.auditor.createEvent({
      eventId: "meetings.factor_considered",
      severityLevel: "low",
      meta: {
        meetingId: input.meetingId,
        factorId: input.factorId,
        considered: input.considered,
      },
    });
    try {
      const store = getMeetingsStore();
      const meeting = store.getMeeting(input.meetingId);
      if (meeting === undefined) {
        throw new Error(`meeting not found: ${input.meetingId}`);
      }
      // Build the merged factors map by reading the current actor's
      // context and applying the patch.
      const actor = await ctx.stateMachines.createOrRestore(
        "meetings.ardLifecycle",
        input.meetingId,
        store.ardSnapshots
      );
      const current = actor.getSnapshot().context as {
        specialFactorsConsidered: Record<string, boolean>;
      };
      const next: Record<string, boolean> = {
        ...current.specialFactorsConsidered,
        [input.factorId]: input.considered,
      };
      await ctx.stateMachines.sendAndPersist(
        actor,
        { type: "record_meeting", specialFactors: next },
        input.meetingId,
        store.ardSnapshots
      );
      const state = currentStateOf(actor.getSnapshot() as ARDSnapshot);
      store.updateMeeting(input.meetingId, { state });
      const out: ConsiderFactorOutput = {
        meetingId: input.meetingId,
        factorId: input.factorId,
        considered: input.considered,
      };
      await evt.success({ factorId: input.factorId });
      return out;
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

/* ============================================================================
 * recordDecision — multi-author meeting decisions (iter 13)
 *
 * Each call appends one decision to the meetings_decisions table. The
 * collab-notes UI fires this on every save; PWN auto-draft (iter 14)
 * groups the decisions by topic to populate PWN fields.
 *
 * CASE_MANAGES-gated — the case manager (or anyone with a
 * CASE_MANAGES edge to the student) can record decisions. Realtime
 * fan-out lands when iter 26 wires the subscribers; the publish
 * call is in place today via publishMeetingsEvent.
 * ========================================================================== */

export const recordDecision = defineServerAction<
  RecordDecisionInput,
  RecordDecisionOutput
>({
  name: "recordDecision",
  ref: recordDecisionActionRef,
  policy: "meetings.recordDecision",
  targetShape: MEETING_PLUS_STUDENT_TARGET,
  normalize: normalizeMeetingTargetWithStudent,
  validateInput(raw): RecordDecisionInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("recordDecision: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    const body = requireString(r.body, "body", "recordDecision");
    if (body.trim().length === 0) {
      throw new Error("recordDecision: body must be non-empty");
    }
    return {
      meetingId: requireString(r.meetingId, "meetingId", "recordDecision"),
      body,
      topic:
        typeof r.topic === "string" && r.topic.trim().length > 0
          ? r.topic.trim()
          : null,
    };
  },
  async handler(input, ctx): Promise<RecordDecisionOutput> {
    const at = new Date().toISOString();
    const decisionId = `dec_${crypto.randomUUID()}`;
    const evt = ctx.auditor.createEvent({
      eventId: "meetings.decision_recorded",
      severityLevel: "low",
      meta: {
        meetingId: input.meetingId,
        decisionId,
        ...(input.topic !== null && input.topic !== undefined
          ? { topic: input.topic }
          : {}),
      },
    });
    try {
      const store = getMeetingsStore();
      store.addDecision({
        id: decisionId,
        meetingId: input.meetingId,
        authorPersonId: ctx.actor,
        body: input.body,
        topic: input.topic ?? null,
        createdAt: at,
      });
      // Iter 13: publish the decision-recorded event for realtime
      // subscribers (iter 26 wires the parent inbox + co-author
      // dashboards). Today the publish is a no-op for surfaces
      // that haven't subscribed; the event still lands in audit.
      publishMeetingsEvent(ctx.actions, ctx.realtime, "meeting.decision_recorded", {
        meetingId: input.meetingId,
        state: "in_meeting" as MeetingState,
        at,
        actor: ctx.actor,
      });
      await evt.success({ decisionId });
      return { decisionId, meetingId: input.meetingId, createdAt: at };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

/* ============================================================================
 * scheduleMeeting — pick a candidate slot (iter 13.5)
 *
 * Updates meetings_meetings.scheduledAt. Does NOT advance the ARD
 * state machine — state remains `proposed` until sendNotice/
 * waiveNotice fires. The case manager iterates on the timestamp
 * freely while the meeting is still proposed.
 *
 * CASE_MANAGES-gated. Realtime broadcast lets parents see the
 * proposed time update in their inbox between switches.
 * ========================================================================== */

export const scheduleMeeting = defineServerAction<
  ScheduleMeetingInput,
  ScheduleMeetingOutput
>({
  name: "scheduleMeeting",
  ref: scheduleMeetingActionRef,
  policy: "meetings.scheduleMeeting",
  targetShape: MEETING_PLUS_STUDENT_TARGET,
  normalize: normalizeMeetingTargetWithStudent,
  validateInput(raw): ScheduleMeetingInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("scheduleMeeting: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    const scheduledAt = requireString(
      r.scheduledAt,
      "scheduledAt",
      "scheduleMeeting",
    );
    if (Number.isNaN(Date.parse(scheduledAt))) {
      throw new Error(
        "scheduleMeeting: input.scheduledAt must be a valid ISO timestamp",
      );
    }
    return {
      meetingId: requireString(r.meetingId, "meetingId", "scheduleMeeting"),
      scheduledAt,
    };
  },
  async handler(input, ctx): Promise<ScheduleMeetingOutput> {
    const evt = ctx.auditor.createEvent({
      eventId: "meetings.scheduled",
      severityLevel: "low",
      meta: {
        meetingId: input.meetingId,
        scheduledAt: input.scheduledAt,
      },
    });
    try {
      const store = getMeetingsStore();
      store.updateMeeting(input.meetingId, { scheduledAt: input.scheduledAt });
      publishMeetingsEvent(ctx.actions, ctx.realtime, "meeting.scheduled", {
        meetingId: input.meetingId,
        state: "proposed" as MeetingState,
        at: input.scheduledAt,
        actor: ctx.actor,
      });
      await evt.success({ scheduledAt: input.scheduledAt });
      return {
        meetingId: input.meetingId,
        scheduledAt: input.scheduledAt,
      };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

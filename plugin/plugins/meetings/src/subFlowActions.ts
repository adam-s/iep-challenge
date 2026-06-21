/**
 * Sub-flow server actions for plugin-meetings.
 *
 * Tranche 5.6 wrapped the parent ARD lifecycle in 10 server actions.
 * This file completes the lifecycle by adding actions for the four
 * sub-flow machines (pwnFlow, consentFlow, safeguardsFlow) registered
 * in Tranche 5.5. Each action:
 *
 *   - validates input
 *   - emits paired audit (begin/success or begin/fail)
 *   - creates or restores its xstate actor via
 *     StateMachineRegistry.createOrRestore + sendAndPersist (D-0026)
 *   - mutates the row metadata in the in-memory store
 *
 * The pattern mirrors actions.ts's `advanceArd` — the row id is the
 * actor's instanceId; the SnapshotStore lives on the
 * MeetingsStore (pwnSnapshots, consentSnapshots, safeguardsSnapshots).
 */
import {
  defineServerAction,
  type ActionRef,
  type PolicyRef,
  type TargetShape,
} from "@plugin/core";

/**
 * Tranche H.1 transitional posture. The 10 sub-flow actions
 * declare themselves open with this reason; H.6 converts each to
 * a named policy. The TS-level requirement (D-0048) forces the
 * decision to be explicit — silent omission is the failure mode
 * this rule prevents.
 */
const OPEN_H1: PolicyRef = {
  kind: "open",
  reason: "H.1 in-flight — policy lands in H.6 meetings migration",
};
const PWN_TARGET: TargetShape = { pwnId: "string" };
const CONSENT_TARGET: TargetShape = { consentId: "string" };
const MEETING_TARGET: TargetShape = { meetingId: "string" };
const STUDENT_TARGET: TargetShape = { studentId: "string" };

/**
 * Iter 11 (IEP product loop): target shape for PWN actions promoted
 * to a PARENTS-gated policy. The policy reads $target.studentId via
 * the meetings.PARENTS edge projection; the input only carries
 * pwnId. The normalize fn resolves pwnId → { pwnId, studentId } by
 * reading the pwn → meeting → studentId chain.
 */
const PWN_PLUS_STUDENT_TARGET: TargetShape = {
  pwnId: "string",
  studentId: "string",
};

async function normalizePwnTargetWithStudent<
  I extends { readonly pwnId: string },
>(input: I): Promise<Readonly<Record<string, unknown>>> {
  const store = getMeetingsStore();
  const pwn = store.getPwn(input.pwnId);
  if (pwn === undefined) {
    throw new Error(`pwn "${input.pwnId}" not found`);
  }
  const meeting = store.getMeeting(pwn.meetingId);
  if (meeting === undefined) {
    throw new Error(
      `pwn "${input.pwnId}" references meeting "${pwn.meetingId}" which does not exist`,
    );
  }
  return { pwnId: input.pwnId, studentId: meeting.studentId };
}

/**
 * Iter 16 (IEP product loop): target shape for consent transitions
 * promoted to a PARENTS-gated policy. The policy reads
 * $target.studentId via the meetings.PARENTS edge projection; the
 * input only carries consentId. The normalize fn resolves
 * consentId → { consentId, studentId } from the consent row.
 */
const CONSENT_PLUS_STUDENT_TARGET: TargetShape = {
  consentId: "string",
  studentId: "string",
};

async function normalizeConsentTargetWithStudent<
  I extends { readonly consentId: string },
>(input: I): Promise<Readonly<Record<string, unknown>>> {
  const store = getMeetingsStore();
  const consent = store.getConsent(input.consentId);
  if (consent === undefined) {
    throw new Error(`consent "${input.consentId}" not found`);
  }
  return { consentId: input.consentId, studentId: consent.studentId };
}

/**
 * Iter 17 (IEP product loop): target shape for safeguards
 * transitions promoted to a policy. The acknowledgement is
 * PARENTS-gated; the policy reads $target.studentId via the
 * meetings.PARENTS edge projection. The action's input contract
 * carries safeguardId only, so normalize chains
 * safeguardId → meetingId → studentId.
 */
const SAFEGUARD_PLUS_STUDENT_TARGET: TargetShape = {
  safeguardId: "string",
  studentId: "string",
};
const MEETING_PLUS_STUDENT_TARGET: TargetShape = {
  meetingId: "string",
  studentId: "string",
};

async function normalizeSafeguardTargetWithStudent<
  I extends { readonly safeguardId: string },
>(input: I): Promise<Readonly<Record<string, unknown>>> {
  const store = getMeetingsStore();
  const sg = store.getSafeguard(input.safeguardId);
  if (sg === undefined) {
    throw new Error(`safeguard "${input.safeguardId}" not found`);
  }
  const meeting = store.getMeeting(sg.meetingId);
  if (meeting === undefined) {
    throw new Error(
      `safeguard "${input.safeguardId}" references meeting "${sg.meetingId}" which does not exist`,
    );
  }
  return { safeguardId: input.safeguardId, studentId: meeting.studentId };
}

async function normalizeMeetingTargetWithStudentForSubflow<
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
  acknowledgePwnActionRef,
  acknowledgeSafeguardsActionRef,
  denyConsentActionRef,
  draftPwnActionRef,
  grantConsentActionRef,
  presentSafeguardsActionRef,
  revokeConsentActionRef,
  savePwnFieldsActionRef,
  sendPwnActionRef,
  startConsentActionRef,
} from "./apiRefs.js";
import { getMeetingsStore } from "./store.js";

function requireString(raw: unknown, field: string, ctx: string): string {
  if (typeof raw !== "string" || raw.length === 0) {
    throw new Error(`${ctx}: input.${field} must be a non-empty string`);
  }
  return raw;
}

/* ============================================================================
 * PWN flow — draftPwn, savePwnFields, sendPwn, acknowledgePwn
 * ========================================================================== */

export interface DraftPwnInput {
  readonly meetingId: string;
  readonly requiredFields: readonly string[];
  readonly initialFields?: Record<string, unknown>;
}

export interface DraftPwnOutput {
  readonly pwnId: string;
  readonly meetingId: string;
  readonly status: string;
  readonly createdAt: string;
}

export const draftPwn = defineServerAction({
  name: "draftPwn",
  ref: draftPwnActionRef,
  policy: OPEN_H1,
  targetShape: MEETING_TARGET,
  validateInput(raw): DraftPwnInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("draftPwn: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    const meetingId = requireString(r.meetingId, "meetingId", "draftPwn");
    if (!Array.isArray(r.requiredFields) || r.requiredFields.length === 0) {
      throw new Error(
        "draftPwn: input.requiredFields must be a non-empty array",
      );
    }
    const requiredFields = r.requiredFields.map((f, i) =>
      requireString(f, `requiredFields[${String(i)}]`, "draftPwn"),
    );
    const initialFields =
      typeof r.initialFields === "object" && r.initialFields !== null
        ? (r.initialFields as Record<string, unknown>)
        : undefined;
    return {
      meetingId,
      requiredFields,
      ...(initialFields !== undefined ? { initialFields } : {}),
    };
  },
  async handler(input, ctx) {
    const evt = ctx.auditor.createEvent({
      eventId: "meetings.pwn_drafted",
      severityLevel: "medium",
      meta: { meetingId: input.meetingId },
    });
    try {
      const store = getMeetingsStore();
      const pwnId = `pwn_${crypto.randomUUID()}`;
      const createdAt = new Date().toISOString();
      store.addPwn({
        id: pwnId,
        meetingId: input.meetingId,
        createdAt,
        createdBy: ctx.actor,
      });
      // createOrRestore with the required-field set as seed input;
      // immediately persist by sending save_fields with the initial
      // payload (or an empty payload).
      const actor = await ctx.stateMachines.createOrRestore(
        "meetings.pwnFlow",
        pwnId,
        store.pwnSnapshots,
        { requiredFields: input.requiredFields },
      );
      if (input.initialFields !== undefined) {
        await ctx.stateMachines.sendAndPersist(
          actor,
          {
            type: "save_fields",
            at: createdAt,
            personId: ctx.actor,
            fields: input.initialFields,
          },
          pwnId,
          store.pwnSnapshots,
        );
      } else {
        // Persist the initial snapshot so a subsequent restore lands
        // back in the same context (requiredFields hydrated).
        await store.pwnSnapshots.set(pwnId, actor.getPersistedSnapshot());
      }
      const status = String(actor.getSnapshot().value);
      const out: DraftPwnOutput = {
        pwnId,
        meetingId: input.meetingId,
        status,
        createdAt,
      };
      await evt.success({ pwnId });
      return out;
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

export interface SavePwnFieldsInput {
  readonly pwnId: string;
  readonly fields: Record<string, unknown>;
}

export interface SavePwnFieldsOutput {
  readonly pwnId: string;
  readonly status: string;
}

export const savePwnFields = defineServerAction({
  name: "savePwnFields",
  ref: savePwnFieldsActionRef,
  policy: OPEN_H1,
  targetShape: PWN_TARGET,
  validateInput(raw): SavePwnFieldsInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("savePwnFields: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    if (typeof r.fields !== "object" || r.fields === null) {
      throw new Error("savePwnFields: input.fields must be an object");
    }
    return {
      pwnId: requireString(r.pwnId, "pwnId", "savePwnFields"),
      fields: r.fields as Record<string, unknown>,
    };
  },
  async handler(input, ctx) {
    const evt = ctx.auditor.createEvent({
      eventId: "meetings.pwn_fields_saved",
      severityLevel: "low",
      meta: { pwnId: input.pwnId },
    });
    try {
      const store = getMeetingsStore();
      if (store.getPwn(input.pwnId) === undefined) {
        throw new Error(`savePwnFields: pwn not found: ${input.pwnId}`);
      }
      const actor = await ctx.stateMachines.createOrRestore(
        "meetings.pwnFlow",
        input.pwnId,
        store.pwnSnapshots,
      );
      await ctx.stateMachines.sendAndPersist(
        actor,
        {
          type: "save_fields",
          at: new Date().toISOString(),
          personId: ctx.actor,
          fields: input.fields,
        },
        input.pwnId,
        store.pwnSnapshots,
      );
      const status = String(actor.getSnapshot().value);
      await evt.success({ status });
      return { pwnId: input.pwnId, status };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

export interface SendPwnInput {
  readonly pwnId: string;
}

export interface SendPwnOutput {
  readonly pwnId: string;
  readonly status: string;
  readonly sentAt: string;
}

export const sendPwn = defineServerAction({
  name: "sendPwn",
  ref: sendPwnActionRef,
  policy: OPEN_H1,
  targetShape: PWN_TARGET,
  validateInput(raw): SendPwnInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("sendPwn: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    return { pwnId: requireString(r.pwnId, "pwnId", "sendPwn") };
  },
  async handler(input, ctx) {
    const at = new Date().toISOString();
    const evt = ctx.auditor.createEvent({
      eventId: "meetings.pwn_sent",
      severityLevel: "medium",
      meta: { pwnId: input.pwnId },
    });
    try {
      const store = getMeetingsStore();
      if (store.getPwn(input.pwnId) === undefined) {
        throw new Error(`sendPwn: pwn not found: ${input.pwnId}`);
      }
      const actor = await ctx.stateMachines.createOrRestore(
        "meetings.pwnFlow",
        input.pwnId,
        store.pwnSnapshots,
      );
      await ctx.stateMachines.sendAndPersist(
        actor,
        { type: "send", at, personId: ctx.actor },
        input.pwnId,
        store.pwnSnapshots,
      );
      const status = String(actor.getSnapshot().value);
      if (status !== "sent") {
        // The guard rejected the transition — fields are incomplete.
        throw new Error(
          "sendPwn: required fields incomplete (machine stayed in draft)",
        );
      }
      await evt.success({});
      return { pwnId: input.pwnId, status, sentAt: at };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

export interface AcknowledgePwnInput {
  readonly pwnId: string;
}

export interface AcknowledgePwnOutput {
  readonly pwnId: string;
  readonly status: string;
  readonly acknowledgedAt: string;
}

export const acknowledgePwn = defineServerAction({
  name: "acknowledgePwn",
  ref: acknowledgePwnActionRef,
  // Iter 11 (IEP product loop): promoted from OPEN_H1 to a
  // PARENTS-gated named policy. Only personas with a
  // meetings.PARENTS edge to the target student can acknowledge a
  // PWN on their behalf. The student-id is resolved from the pwn's
  // meeting record via normalize so the action's input contract
  // (pwnId only) stays unchanged.
  policy: "meetings.acknowledgePwn",
  targetShape: PWN_PLUS_STUDENT_TARGET,
  normalize: normalizePwnTargetWithStudent,
  validateInput(raw): AcknowledgePwnInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("acknowledgePwn: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    return { pwnId: requireString(r.pwnId, "pwnId", "acknowledgePwn") };
  },
  async handler(input, ctx) {
    const at = new Date().toISOString();
    const evt = ctx.auditor.createEvent({
      eventId: "meetings.pwn_acknowledged",
      severityLevel: "medium",
      meta: { pwnId: input.pwnId },
    });
    try {
      const store = getMeetingsStore();
      if (store.getPwn(input.pwnId) === undefined) {
        throw new Error(`acknowledgePwn: pwn not found: ${input.pwnId}`);
      }
      const actor = await ctx.stateMachines.createOrRestore(
        "meetings.pwnFlow",
        input.pwnId,
        store.pwnSnapshots,
      );
      await ctx.stateMachines.sendAndPersist(
        actor,
        { type: "acknowledge", at, personId: ctx.actor },
        input.pwnId,
        store.pwnSnapshots,
      );
      const status = String(actor.getSnapshot().value);
      await evt.success({});
      return { pwnId: input.pwnId, status, acknowledgedAt: at };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

/* ============================================================================
 * Consent flow — startConsent, grantConsent, denyConsent, revokeConsent
 * ========================================================================== */

export interface StartConsentInput {
  readonly studentId: string;
  readonly meetingId?: string;
  readonly type: "initial_evaluation" | "initial_services";
}

export interface StartConsentOutput {
  readonly consentId: string;
  readonly studentId: string;
  readonly status: string;
  readonly createdAt: string;
}

export const startConsent = defineServerAction({
  name: "startConsent",
  ref: startConsentActionRef,
  // Iter 16 (IEP product loop): CASE_MANAGES-gated. Only the
  // student's case manager can initiate a consent request. Parents
  // grant/deny via the consent-id-scoped actions below.
  policy: "meetings.startConsent",
  targetShape: STUDENT_TARGET,
  validateInput(raw): StartConsentInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("startConsent: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    const t = r.type;
    if (t !== "initial_evaluation" && t !== "initial_services") {
      throw new Error(
        "startConsent: input.type must be 'initial_evaluation' or 'initial_services'",
      );
    }
    const meetingId =
      typeof r.meetingId === "string" && r.meetingId.length > 0
        ? r.meetingId
        : undefined;
    return {
      studentId: requireString(r.studentId, "studentId", "startConsent"),
      type: t,
      ...(meetingId !== undefined ? { meetingId } : {}),
    };
  },
  async handler(input, ctx) {
    const evt = ctx.auditor.createEvent({
      eventId: "meetings.consent_started",
      severityLevel: "low",
      meta: { studentId: input.studentId, type: input.type },
    });
    try {
      const store = getMeetingsStore();
      const consentId = `consent_${crypto.randomUUID()}`;
      const createdAt = new Date().toISOString();
      store.addConsent({
        id: consentId,
        studentId: input.studentId,
        meetingId: input.meetingId ?? null,
        type: input.type,
        createdAt,
      });
      const actor = await ctx.stateMachines.createOrRestore(
        "meetings.consentFlow",
        consentId,
        store.consentSnapshots,
        {},
      );
      // Persist the initial pending snapshot.
      await store.consentSnapshots.set(consentId, actor.getPersistedSnapshot());
      const status = String(actor.getSnapshot().value);
      await evt.success({ consentId });
      return {
        consentId,
        studentId: input.studentId,
        status,
        createdAt,
      };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

function makeConsentTransition(opts: {
  name: string;
  ref: ActionRef<
    { consentId: string; note?: string },
    { consentId: string; status: string; at: string }
  >;
  eventId: string;
  buildEvent: (
    at: string,
    personId: string,
    note: string | undefined,
  ) => { type: "grant" | "deny" | "revoke"; at: string; personId: string } & Record<string, unknown>;
  unexpectedStateMessage: string;
  acceptedStates: readonly string[];
  /**
   * Iter 16: opt-in PARENTS gating. Each consent transition has its
   * own named policy (qualified action id). The normalize chain
   * resolves consentId → studentId so the policy can reference
   * $target.studentId. When set, also widens the target shape to
   * include studentId.
   */
  promotedPolicy?: string;
}) {
  return defineServerAction<
    { readonly consentId: string; readonly note?: string },
    { consentId: string; status: string; at: string }
  >({
    name: opts.name,
    ref: opts.ref,
    policy: opts.promotedPolicy ?? OPEN_H1,
    targetShape:
      opts.promotedPolicy !== undefined
        ? CONSENT_PLUS_STUDENT_TARGET
        : CONSENT_TARGET,
    ...(opts.promotedPolicy !== undefined
      ? { normalize: normalizeConsentTargetWithStudent }
      : {}),
    validateInput(raw) {
      if (typeof raw !== "object" || raw === null) {
        throw new Error(`${opts.name}: input must be an object`);
      }
      const r = raw as Record<string, unknown>;
      const note =
        typeof r.note === "string" && r.note.length > 0 ? r.note : undefined;
      return {
        consentId: requireString(r.consentId, "consentId", opts.name),
        ...(note !== undefined ? { note } : {}),
      };
    },
    async handler(input, ctx) {
      const at = new Date().toISOString();
      const evt = ctx.auditor.createEvent({
        eventId: opts.eventId,
        severityLevel: "high",
        meta: { consentId: input.consentId },
      });
      try {
        const store = getMeetingsStore();
        if (store.getConsent(input.consentId) === undefined) {
          throw new Error(
            `${opts.name}: consent not found: ${input.consentId}`,
          );
        }
        const actor = await ctx.stateMachines.createOrRestore(
          "meetings.consentFlow",
          input.consentId,
          store.consentSnapshots,
        );
        await ctx.stateMachines.sendAndPersist(
          actor,
          opts.buildEvent(at, ctx.actor, input.note),
          input.consentId,
          store.consentSnapshots,
        );
        const status = String(actor.getSnapshot().value);
        if (!opts.acceptedStates.includes(status)) {
          throw new Error(opts.unexpectedStateMessage);
        }
        await evt.success({ status });
        return { consentId: input.consentId, status, at };
      } catch (err) {
        await evt.fail(err);
        throw err;
      }
    },
  });
}

export const grantConsent = makeConsentTransition({
  name: "grantConsent",
  ref: grantConsentActionRef,
  eventId: "meetings.consent_granted",
  buildEvent: (at, personId, note) => ({
    type: "grant",
    at,
    personId,
    ...(note !== undefined ? { notes: note } : {}),
  }),
  unexpectedStateMessage: "grantConsent: transition rejected (machine in unexpected state)",
  acceptedStates: ["granted"],
  promotedPolicy: "meetings.grantConsent",
});

export const denyConsent = makeConsentTransition({
  name: "denyConsent",
  ref: denyConsentActionRef,
  eventId: "meetings.consent_denied",
  buildEvent: (at, personId, note) => ({
    type: "deny",
    at,
    personId,
    ...(note !== undefined ? { notes: note } : {}),
  }),
  unexpectedStateMessage: "denyConsent: transition rejected",
  acceptedStates: ["denied"],
  promotedPolicy: "meetings.denyConsent",
});

export const revokeConsent = makeConsentTransition({
  name: "revokeConsent",
  ref: revokeConsentActionRef,
  eventId: "meetings.consent_revoked",
  buildEvent: (at, personId, note) => ({
    type: "revoke",
    at,
    personId,
    ...(note !== undefined ? { reason: note } : {}),
  }),
  unexpectedStateMessage: "revokeConsent: only granted consent can be revoked",
  acceptedStates: ["revoked"],
  promotedPolicy: "meetings.revokeConsent",
});

/* ============================================================================
 * Safeguards flow — presentSafeguards, acknowledgeSafeguards
 * ========================================================================== */

export interface PresentSafeguardsInput {
  readonly meetingId: string;
}

export interface PresentSafeguardsOutput {
  readonly safeguardId: string;
  readonly meetingId: string;
  readonly status: string;
  readonly createdAt: string;
}

export const presentSafeguards = defineServerAction({
  name: "presentSafeguards",
  ref: presentSafeguardsActionRef,
  // Iter 17 (IEP product loop): CASE_MANAGES-gated. Presenting the
  // procedural safeguards notice to the parent is a case-manager
  // move that opens the §300.504 acknowledgement window.
  policy: "meetings.presentSafeguards",
  targetShape: MEETING_PLUS_STUDENT_TARGET,
  normalize: normalizeMeetingTargetWithStudentForSubflow,
  validateInput(raw): PresentSafeguardsInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("presentSafeguards: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    return {
      meetingId: requireString(r.meetingId, "meetingId", "presentSafeguards"),
    };
  },
  async handler(input, ctx) {
    const evt = ctx.auditor.createEvent({
      eventId: "meetings.safeguards_presented",
      severityLevel: "low",
      meta: { meetingId: input.meetingId },
    });
    try {
      const store = getMeetingsStore();
      const safeguardId = `sg_${crypto.randomUUID()}`;
      const createdAt = new Date().toISOString();
      store.addSafeguard({
        id: safeguardId,
        meetingId: input.meetingId,
        createdAt,
      });
      const actor = await ctx.stateMachines.createOrRestore(
        "meetings.safeguardsFlow",
        safeguardId,
        store.safeguardsSnapshots,
        {},
      );
      await store.safeguardsSnapshots.set(
        safeguardId,
        actor.getPersistedSnapshot(),
      );
      const status = String(actor.getSnapshot().value);
      await evt.success({ safeguardId });
      return {
        safeguardId,
        meetingId: input.meetingId,
        status,
        createdAt,
      };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

export interface AcknowledgeSafeguardsInput {
  readonly safeguardId: string;
}

export interface AcknowledgeSafeguardsOutput {
  readonly safeguardId: string;
  readonly status: string;
  readonly acknowledgedAt: string;
}

export const acknowledgeSafeguards = defineServerAction({
  name: "acknowledgeSafeguards",
  ref: acknowledgeSafeguardsActionRef,
  // Iter 17 (IEP product loop): PARENTS-gated. The acknowledgement
  // is the parent's record-of-receipt that closes the §300.504
  // window. Normalize resolves safeguardId → meetingId → studentId
  // so the policy expression reads $target.studentId.
  policy: "meetings.acknowledgeSafeguards",
  targetShape: SAFEGUARD_PLUS_STUDENT_TARGET,
  normalize: normalizeSafeguardTargetWithStudent,
  validateInput(raw): AcknowledgeSafeguardsInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("acknowledgeSafeguards: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    return {
      safeguardId: requireString(
        r.safeguardId,
        "safeguardId",
        "acknowledgeSafeguards",
      ),
    };
  },
  async handler(input, ctx) {
    const at = new Date().toISOString();
    const evt = ctx.auditor.createEvent({
      eventId: "meetings.safeguards_acknowledged",
      severityLevel: "medium",
      meta: { safeguardId: input.safeguardId },
    });
    try {
      const store = getMeetingsStore();
      if (store.getSafeguard(input.safeguardId) === undefined) {
        throw new Error(
          `acknowledgeSafeguards: safeguard not found: ${input.safeguardId}`,
        );
      }
      const actor = await ctx.stateMachines.createOrRestore(
        "meetings.safeguardsFlow",
        input.safeguardId,
        store.safeguardsSnapshots,
      );
      await ctx.stateMachines.sendAndPersist(
        actor,
        { type: "acknowledge", at, personId: ctx.actor },
        input.safeguardId,
        store.safeguardsSnapshots,
      );
      const status = String(actor.getSnapshot().value);
      await evt.success({ status });
      return {
        safeguardId: input.safeguardId,
        status,
        acknowledgedAt: at,
      };
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

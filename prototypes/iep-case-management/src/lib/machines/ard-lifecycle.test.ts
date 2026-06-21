import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import {
  type ARDContext,
  type ARDParticipant,
  ardLifecycleMachine,
  recordingGate,
  replayARDLifecycle,
} from "./ard-lifecycle";

const FULL_SPECIAL_FACTORS = {
  behavior_impedes_learning: false,
  limited_english_proficiency: false,
  blind_or_visually_impaired: false,
  deaf_or_hard_of_hearing: false,
  communication_needs: false,
  assistive_technology: false,
};

function participant(
  personId: string,
  requiredRole: ARDParticipant["requiredRole"],
  signed = true,
  agreement: ARDParticipant["agreement"] = "agree",
): ARDParticipant {
  return {
    personId,
    requiredRole,
    attendedAt: signed ? "2026-03-15T13:00:00Z" : undefined,
    signatureAt: signed ? "2026-03-15T14:30:00Z" : undefined,
    agreement: signed ? agreement : undefined,
  };
}

describe("ardLifecycleMachine — happy path (annual)", () => {
  it("walks proposed → notice_pending → in_meeting → recording → finalized", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: { meetingId: "m1", subtype: "annual" },
    });
    actor.start();
    expect(actor.getSnapshot().value).toBe("proposed");

    actor.send({ type: "send_notice", sentAt: "2026-03-08", actorPersonId: "p-cm" });
    expect(actor.getSnapshot().value).toBe("notice_pending");

    actor.send({ type: "convene", conveneAt: "2026-03-15T13:00:00Z", actorPersonId: "p-cm" });
    expect(actor.getSnapshot().value).toBe("in_meeting");

    // Record required attendees with signatures + agreement.
    for (const p of [
      participant("p-lea", "lea_representative"),
      participant("p-parent", "parent"),
      participant("p-gen", "gen_ed_teacher"),
      participant("p-sped", "special_ed_teacher"),
    ]) {
      actor.send({ type: "record_attendance", actorPersonId: "p-cm", participantUpdate: p });
    }

    actor.send({
      type: "record_meeting",
      recordedAt: "2026-03-15T15:00:00Z",
      actorPersonId: "p-cm",
      specialFactors: FULL_SPECIAL_FACTORS,
    });
    expect(actor.getSnapshot().value).toBe("recording");

    actor.send({ type: "finalize", finalizedAt: "2026-03-15T15:30:00Z", actorPersonId: "p-cm" });
    expect(actor.getSnapshot().value).toBe("finalized");
  });
});

describe("recordingGate", () => {
  it("rejects when a required-role participant is missing", () => {
    const ctx: ARDContext = {
      meetingId: "m1",
      subtype: "annual",
      participants: [
        participant("p-lea", "lea_representative"),
        participant("p-gen", "gen_ed_teacher"),
        participant("p-sped", "special_ed_teacher"),
        // no parent
      ],
      specialFactorsConsidered: FULL_SPECIAL_FACTORS,
    };
    const r = recordingGate(ctx);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/parent/);
  });

  it("rejects when a special-factor prong is missing", () => {
    const ctx: ARDContext = {
      meetingId: "m1",
      subtype: "annual",
      participants: [
        participant("p-lea", "lea_representative"),
        participant("p-parent", "parent"),
        participant("p-gen", "gen_ed_teacher"),
        participant("p-sped", "special_ed_teacher"),
      ],
      specialFactorsConsidered: {
        ...FULL_SPECIAL_FACTORS,
        // remove one prong
        assistive_technology: undefined as unknown as boolean,
      },
    };
    const r = recordingGate(ctx);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/special-factor/);
  });

  it("accepts excusal-with-agreement-on-file in lieu of a signed attendance", () => {
    const excused: ARDParticipant = {
      personId: "p-gen",
      requiredRole: "gen_ed_teacher",
      excused: { excusedAt: "2026-03-15", agreementOnFile: true },
    };
    const ctx: ARDContext = {
      meetingId: "m1",
      subtype: "annual",
      participants: [
        participant("p-lea", "lea_representative"),
        participant("p-parent", "parent"),
        excused,
        participant("p-sped", "special_ed_teacher"),
      ],
      specialFactorsConsidered: FULL_SPECIAL_FACTORS,
    };
    expect(recordingGate(ctx)).toEqual({ ok: true });
  });

  it("amendment_without_meeting bypasses the gate", () => {
    const ctx: ARDContext = {
      meetingId: "m2",
      subtype: "amendment_without_meeting",
      participants: [],
      specialFactorsConsidered: {},
    };
    expect(recordingGate(ctx)).toEqual({ ok: true });
  });
});

describe("ardLifecycleMachine — finalize guard", () => {
  it("rejects finalize from recording if recordingGate fails", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: { meetingId: "m3", subtype: "annual" },
    });
    actor.start();
    actor.send({ type: "send_notice", sentAt: "2026-03-08", actorPersonId: "p-cm" });
    actor.send({ type: "convene", conveneAt: "2026-03-15", actorPersonId: "p-cm" });
    actor.send({
      type: "record_meeting",
      recordedAt: "2026-03-15T15:00:00Z",
      actorPersonId: "p-cm",
      specialFactors: FULL_SPECIAL_FACTORS,
    });
    expect(actor.getSnapshot().value).toBe("recording");
    // No participants → guard fails.
    actor.send({ type: "finalize", finalizedAt: "2026-03-15T15:30:00Z", actorPersonId: "p-cm" });
    expect(actor.getSnapshot().value).toBe("recording");
  });
});

describe("ardLifecycleMachine — recess + reconvene (OBL-019)", () => {
  it("supports recess → reconvene → recording", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: { meetingId: "m4", subtype: "annual" },
    });
    actor.start();
    actor.send({ type: "send_notice", sentAt: "2026-03-08", actorPersonId: "p-cm" });
    actor.send({ type: "convene", conveneAt: "2026-03-15", actorPersonId: "p-cm" });
    actor.send({
      type: "invoke_recess",
      startedAt: "2026-03-15T14:00:00Z",
      endsAt: "2026-03-29T14:00:00Z",
      actorPersonId: "p-cm",
    });
    expect(actor.getSnapshot().value).toBe("recessed");
    expect(actor.getSnapshot().context.recessEndsAt).toBe("2026-03-29T14:00:00Z");

    actor.send({ type: "reconvene", actorPersonId: "p-cm" });
    expect(actor.getSnapshot().value).toBe("in_meeting");
  });

  it("19 TAC §89.1055(p)(1) — recess refused when student presents campus danger", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: { meetingId: "m4b", subtype: "annual" },
    });
    actor.start();
    actor.send({ type: "send_notice", sentAt: "2026-03-08", actorPersonId: "p-cm" });
    actor.send({ type: "convene", conveneAt: "2026-03-15", actorPersonId: "p-cm" });
    actor.send({
      type: "invoke_recess",
      startedAt: "2026-03-15T14:00:00Z",
      endsAt: "2026-03-29T14:00:00Z",
      actorPersonId: "p-cm",
      studentPresentsCampusDanger: true,
    });
    // Recess refused — machine stays in in_meeting.
    expect(actor.getSnapshot().value).toBe("in_meeting");
  });

  it("19 TAC §89.1055(p)(1) — recess refused on expellable offense", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: { meetingId: "m4c", subtype: "annual" },
    });
    actor.start();
    actor.send({ type: "send_notice", sentAt: "2026-03-08", actorPersonId: "p-cm" });
    actor.send({ type: "convene", conveneAt: "2026-03-15", actorPersonId: "p-cm" });
    actor.send({
      type: "invoke_recess",
      startedAt: "2026-03-15T14:00:00Z",
      endsAt: "2026-03-29T14:00:00Z",
      actorPersonId: "p-cm",
      studentCommittedExpellableOffense: true,
    });
    expect(actor.getSnapshot().value).toBe("in_meeting");
  });
});

describe("ardLifecycleMachine — amendment_without_meeting", () => {
  it("bypasses meeting and finalizes from written_amendment", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: { meetingId: "m5", subtype: "amendment_without_meeting" },
    });
    actor.start();
    actor.send({
      type: "amend_without_meeting",
      actorPersonId: "p-cm",
      documentRef: "amendment-2026-01.pdf",
    });
    expect(actor.getSnapshot().value).toBe("written_amendment");

    actor.send({ type: "finalize", finalizedAt: "2026-01-15", actorPersonId: "p-cm" });
    expect(actor.getSnapshot().value).toBe("finalized");
  });
});

describe("replayARDLifecycle", () => {
  it("walks an event stream through to finalized state deterministically", () => {
    const events = [
      { action: "ard.notice_sent", actorPersonId: "p-cm", at: "2026-03-08T00:00:00Z" },
      { action: "ard.convened", actorPersonId: "p-cm", at: "2026-03-15T13:00:00Z" },
      {
        action: "ard.attendance_recorded",
        actorPersonId: "p-cm",
        at: "2026-03-15T13:05:00Z",
        metadata: { participant: participant("p-lea", "lea_representative") },
      },
      {
        action: "ard.attendance_recorded",
        actorPersonId: "p-cm",
        at: "2026-03-15T13:06:00Z",
        metadata: { participant: participant("p-parent", "parent") },
      },
      {
        action: "ard.attendance_recorded",
        actorPersonId: "p-cm",
        at: "2026-03-15T13:07:00Z",
        metadata: { participant: participant("p-gen", "gen_ed_teacher") },
      },
      {
        action: "ard.attendance_recorded",
        actorPersonId: "p-cm",
        at: "2026-03-15T13:08:00Z",
        metadata: { participant: participant("p-sped", "special_ed_teacher") },
      },
      {
        action: "ard.recorded",
        actorPersonId: "p-cm",
        at: "2026-03-15T15:00:00Z",
        metadata: { specialFactors: FULL_SPECIAL_FACTORS },
      },
      { action: "ard.finalized", actorPersonId: "p-cm", at: "2026-03-15T15:30:00Z" },
    ];
    const r = replayARDLifecycle({ meetingId: "m1", subtype: "annual", events });
    expect(r.state).toBe("finalized");
    expect(r.ignored.length).toBe(0);
    expect(r.context.participants.length).toBe(4);
  });

  it("flags an out-of-sequence event as ignored (tamper signal)", () => {
    const events = [
      // Try to finalize before sending notice or convening.
      { action: "ard.finalized", actorPersonId: "p-cm", at: "2026-03-15T15:30:00Z" },
    ];
    const r = replayARDLifecycle({ meetingId: "m1", subtype: "annual", events });
    expect(r.state).toBe("proposed");
    expect(r.ignored.length).toBe(1);
  });
});

import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import {
  type ARDContext,
  type ARDParticipant,
  ardLifecycleMachine,
  quorumGate,
  recordingGate,
  replayARDLifecycle,
  REQUIRED_SPECIAL_FACTORS,
  stringifyState,
  topLevelState,
} from "./machine";

/**
 * Helper: spawn a fresh actor with sensible defaults for "annual" ARD.
 * Subtype defaults to annual; participants/required-roles can be overridden.
 */
function spawn(over: Partial<ARDContext> = {}) {
  const actor = createActor(ardLifecycleMachine, {
    input: {
      meetingId: "m-1",
      subtype: "annual",
      requiredRoles: [
        "lea_representative",
        "parent",
        "gen_ed_teacher",
        "special_ed_teacher",
      ],
      ...over,
    },
  });
  actor.start();
  return actor;
}

function fullParticipants(opts?: {
  signed?: boolean;
  attended?: boolean;
  agreement?: "agree" | "disagree" | "agree_with_exceptions";
}): ARDParticipant[] {
  const signed = opts?.signed ?? true;
  const attended = opts?.attended ?? true;
  const agreement = opts?.agreement ?? "agree";
  const now = "2026-05-13T10:00:00Z";
  return [
    {
      personId: "lea-1",
      requiredRole: "lea_representative",
      attendedAt: attended ? now : undefined,
      signatureAt: signed ? now : undefined,
      agreement,
    },
    {
      personId: "parent-1",
      requiredRole: "parent",
      attendedAt: attended ? now : undefined,
      signatureAt: signed ? now : undefined,
      agreement,
    },
    {
      personId: "gened-1",
      requiredRole: "gen_ed_teacher",
      attendedAt: attended ? now : undefined,
      signatureAt: signed ? now : undefined,
      agreement,
    },
    {
      personId: "sped-1",
      requiredRole: "special_ed_teacher",
      attendedAt: attended ? now : undefined,
      signatureAt: signed ? now : undefined,
      agreement,
    },
  ];
}

function allSpecialFactors() {
  return Object.fromEntries(
    REQUIRED_SPECIAL_FACTORS.map((k) => [k, true]),
  ) as Record<string, boolean>;
}

describe("ARD lifecycle machine — initial state", () => {
  it("starts in proposed", () => {
    const a = spawn();
    expect(a.getSnapshot().value).toBe("proposed");
  });
});

describe("notice path", () => {
  it("proposed → notice_pending via send_notice", () => {
    const a = spawn();
    a.send({
      type: "send_notice",
      sentAt: "2026-05-13T10:00:00Z",
      actorPersonId: "p1",
    });
    expect(a.getSnapshot().value).toBe("notice_pending");
    expect(a.getSnapshot().context.noticeSentAt).toBe("2026-05-13T10:00:00Z");
  });

  it("proposed → in_meeting via waive_5_day_notice (parent waiver)", () => {
    const a = spawn();
    a.send({
      type: "waive_5_day_notice",
      at: "2026-05-13T10:00:00Z",
      actorPersonId: "parent-1",
    });
    expect(a.getSnapshot().value).toBe("in_meeting");
    expect(a.getSnapshot().context.noticeWaiverSigned).toBe(true);
  });
});

describe("quorum guard on convene_meeting", () => {
  it("rejects convene without quorum", () => {
    const a = spawn();
    a.send({ type: "send_notice", sentAt: "t1", actorPersonId: "p1" });
    a.send({ type: "convene_meeting", conveneAt: "t2", actorPersonId: "p1" });
    expect(a.getSnapshot().value).toBe("notice_pending");
  });

  it("admits convene when all four required roles attended", () => {
    const a = spawn({ participants: fullParticipants({ signed: false }) });
    a.send({ type: "send_notice", sentAt: "t1", actorPersonId: "p1" });
    a.send({ type: "convene_meeting", conveneAt: "t2", actorPersonId: "p1" });
    expect(a.getSnapshot().value).toBe("in_meeting");
  });

  it("admits convene when missing role is excused with input", () => {
    const ps = fullParticipants({ signed: false });
    ps[2] = {
      personId: "gened-1",
      requiredRole: "gen_ed_teacher",
      excused: { excusedAt: "t0", agreementOnFile: true },
    };
    const a = spawn({ participants: ps });
    a.send({ type: "send_notice", sentAt: "t1", actorPersonId: "p1" });
    a.send({ type: "convene_meeting", conveneAt: "t2", actorPersonId: "p1" });
    expect(a.getSnapshot().value).toBe("in_meeting");
  });

  it("amendment_without_meeting subtype bypasses quorum check at convene", () => {
    // Amendments skip the convene_meeting path entirely; quorumGate returns ok=true.
    const ctx: ARDContext = {
      meetingId: "m-1",
      subtype: "amendment_without_meeting",
      noticeWaiverSigned: false,
      participants: [],
      requiredRoles: [
        "lea_representative",
        "parent",
        "gen_ed_teacher",
        "special_ed_teacher",
      ],
      specialFactorsConsidered: {},
      activePhysicalDanger: false,
      expellableOffense: false,
    };
    expect(quorumGate(ctx).ok).toBe(true);
  });
});

describe("consensus path", () => {
  it("in_meeting → reconciled via consensus_reached", () => {
    const a = spawn({ participants: fullParticipants({ signed: false }) });
    a.send({ type: "send_notice", sentAt: "t1", actorPersonId: "p1" });
    a.send({ type: "convene_meeting", conveneAt: "t2", actorPersonId: "p1" });
    a.send({ type: "consensus_reached", at: "t3", actorPersonId: "p1" });
    expect(a.getSnapshot().value).toBe("reconciled");
  });

  it("reconciled → adjourned_recording via sign_agreement", () => {
    const a = spawn({ participants: fullParticipants({ signed: false }) });
    a.send({ type: "send_notice", sentAt: "t1", actorPersonId: "p1" });
    a.send({ type: "convene_meeting", conveneAt: "t2", actorPersonId: "p1" });
    a.send({ type: "consensus_reached", at: "t3", actorPersonId: "p1" });
    a.send({ type: "sign_agreement", at: "t4", actorPersonId: "p1" });
    expect(a.getSnapshot().value).toBe("adjourned_recording");
  });
});

describe("recess guard (19 TAC §89.1055(p)(1))", () => {
  it("blocks recess when student presents active physical danger", () => {
    const a = spawn({
      participants: fullParticipants({ signed: false }),
      activePhysicalDanger: true,
    });
    a.send({ type: "send_notice", sentAt: "t1", actorPersonId: "p1" });
    a.send({ type: "convene_meeting", conveneAt: "t2", actorPersonId: "p1" });
    a.send({
      type: "disagree_on_required_elements",
      startedAt: "t3",
      endsAt: "t4",
      actorPersonId: "p1",
    });
    expect(a.getSnapshot().value).toBe("in_meeting");
  });

  it("blocks recess when student committed expellable offense", () => {
    const a = spawn({
      participants: fullParticipants({ signed: false }),
      expellableOffense: true,
    });
    a.send({ type: "send_notice", sentAt: "t1", actorPersonId: "p1" });
    a.send({ type: "convene_meeting", conveneAt: "t2", actorPersonId: "p1" });
    a.send({
      type: "disagree_on_required_elements",
      startedAt: "t3",
      endsAt: "t4",
      actorPersonId: "p1",
    });
    expect(a.getSnapshot().value).toBe("in_meeting");
  });

  it("admits recess when neither carve-out flag is set", () => {
    const a = spawn({ participants: fullParticipants({ signed: false }) });
    a.send({ type: "send_notice", sentAt: "t1", actorPersonId: "p1" });
    a.send({ type: "convene_meeting", conveneAt: "t2", actorPersonId: "p1" });
    a.send({
      type: "disagree_on_required_elements",
      startedAt: "t3",
      endsAt: "t4",
      actorPersonId: "p1",
    });
    expect(a.getSnapshot().value).toBe("recess_pending");
    expect(a.getSnapshot().context.recessStartedAt).toBe("t3");
  });
});

describe("recess paths", () => {
  it("recess_pending → in_meeting via reconvene", () => {
    const a = spawn({ participants: fullParticipants({ signed: false }) });
    a.send({ type: "send_notice", sentAt: "t1", actorPersonId: "p1" });
    a.send({ type: "convene_meeting", conveneAt: "t2", actorPersonId: "p1" });
    a.send({
      type: "disagree_on_required_elements",
      startedAt: "t3",
      endsAt: "t4",
      actorPersonId: "p1",
    });
    a.send({ type: "reconvene", at: "t5", actorPersonId: "p1" });
    expect(a.getSnapshot().value).toBe("in_meeting");
  });

  it("recess_pending → forced_implementation via force_district_implementation", () => {
    const a = spawn({ participants: fullParticipants({ signed: false }) });
    a.send({ type: "send_notice", sentAt: "t1", actorPersonId: "p1" });
    a.send({ type: "convene_meeting", conveneAt: "t2", actorPersonId: "p1" });
    a.send({
      type: "disagree_on_required_elements",
      startedAt: "t3",
      endsAt: "t4",
      actorPersonId: "p1",
    });
    a.send({
      type: "force_district_implementation",
      at: "t5",
      actorPersonId: "p1",
    });
    expect(a.getSnapshot().value).toBe("forced_implementation");
    expect(a.getSnapshot().context.forcedImplementationAt).toBe("t5");
  });

  it("in_meeting → adjourned_recording via waive_recess", () => {
    const a = spawn({ participants: fullParticipants({ signed: false }) });
    a.send({ type: "send_notice", sentAt: "t1", actorPersonId: "p1" });
    a.send({ type: "convene_meeting", conveneAt: "t2", actorPersonId: "p1" });
    a.send({ type: "waive_recess", at: "t3", actorPersonId: "p1" });
    expect(a.getSnapshot().value).toBe("adjourned_recording");
  });
});

describe("recording gate", () => {
  it("blocks compile_deliberations when special-factors incomplete", () => {
    const a = spawn({ participants: fullParticipants() });
    a.send({ type: "send_notice", sentAt: "t1", actorPersonId: "p1" });
    a.send({ type: "convene_meeting", conveneAt: "t2", actorPersonId: "p1" });
    a.send({ type: "consensus_reached", at: "t3", actorPersonId: "p1" });
    a.send({ type: "sign_agreement", at: "t4", actorPersonId: "p1" });
    a.send({
      type: "compile_deliberations",
      at: "t5",
      actorPersonId: "p1",
    });
    expect(a.getSnapshot().value).toBe("adjourned_recording");
    const r = recordingGate(a.getSnapshot().context);
    expect(r.ok).toBe(false);
  });

  it("admits compile_deliberations once special-factors all considered", () => {
    const a = spawn({ participants: fullParticipants() });
    a.send({ type: "send_notice", sentAt: "t1", actorPersonId: "p1" });
    a.send({ type: "convene_meeting", conveneAt: "t2", actorPersonId: "p1" });
    a.send({ type: "consensus_reached", at: "t3", actorPersonId: "p1" });
    a.send({ type: "sign_agreement", at: "t4", actorPersonId: "p1" });
    a.send({
      type: "record_meeting",
      recordedAt: "t4b",
      actorPersonId: "p1",
      specialFactors: allSpecialFactors(),
    });
    a.send({
      type: "compile_deliberations",
      at: "t5",
      actorPersonId: "p1",
    });
    expect(stringifyState(a.getSnapshot().value)).toBe("finalized.locked");
    expect(a.getSnapshot().matches("finalized")).toBe(true);
    expect(a.getSnapshot().context.finalizedAt).toBe("t5");
  });
});

describe("recording gate — OBL-038 dissent guard", () => {
  // OBL-038 / 19 TAC §89.1050(f): the team decision is by consensus, not
  // majority vote. A recorded "disagree" from any *required* role must
  // block finalization so the team enters recess (OBL-019) and reconvenes.
  function withSpecialFactors(participants: ARDParticipant[]): ARDContext {
    return {
      meetingId: "m-1",
      subtype: "annual",
      requiredRoles: [
        "lea_representative",
        "parent",
        "gen_ed_teacher",
        "special_ed_teacher",
      ],
      participants,
      specialFactorsConsidered: allSpecialFactors(),
    } as ARDContext;
  }

  it("admits when every required role agrees", () => {
    const ctx = withSpecialFactors(
      fullParticipants({ agreement: "agree" }),
    );
    const r = recordingGate(ctx);
    expect(r.ok).toBe(true);
  });

  it("rejects when a required role recorded disagreement (OBL-038)", () => {
    const ps = fullParticipants({ agreement: "agree" });
    // Parent dissents — a required role with "disagree" must trigger
    // OBL-038 regardless of the other three roles' agreement.
    const parent = ps.find((p) => p.requiredRole === "parent");
    if (!parent) throw new Error("test fixture missing parent");
    parent.agreement = "disagree";
    const r = recordingGate(withSpecialFactors(ps));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toContain("OBL-038");
    expect(r.reason).toContain("parent");
  });

  it("admits when a non-required role disagrees", () => {
    // "evaluator" is a valid ARDRequiredRole but is NOT in the default
    // ctx.requiredRoles set (which is lea_rep + parent + gen_ed + sped).
    // A non-required participant's disagreement does not block.
    const ps: ARDParticipant[] = [
      ...fullParticipants({ agreement: "agree" }),
      {
        personId: "evaluator-1",
        requiredRole: "evaluator",
        attendedAt: "2026-05-13T10:00:00Z",
        signatureAt: "2026-05-13T10:00:00Z",
        agreement: "disagree",
      },
    ];
    const r = recordingGate(withSpecialFactors(ps));
    expect(r.ok).toBe(true);
  });

  it("admits agree_with_exceptions (partial agreement, not dissent)", () => {
    const ctx = withSpecialFactors(
      fullParticipants({ agreement: "agree_with_exceptions" }),
    );
    const r = recordingGate(ctx);
    expect(r.ok).toBe(true);
  });
});

describe("forced implementation finalize", () => {
  it("forced_implementation → finalized via finalize_forced", () => {
    const a = spawn({ participants: fullParticipants({ signed: false }) });
    a.send({ type: "send_notice", sentAt: "t1", actorPersonId: "p1" });
    a.send({ type: "convene_meeting", conveneAt: "t2", actorPersonId: "p1" });
    a.send({
      type: "disagree_on_required_elements",
      startedAt: "t3",
      endsAt: "t4",
      actorPersonId: "p1",
    });
    a.send({
      type: "force_district_implementation",
      at: "t5",
      actorPersonId: "p1",
    });
    a.send({ type: "finalize_forced", at: "t6", actorPersonId: "p1" });
    expect(stringifyState(a.getSnapshot().value)).toBe("finalized.locked");
    expect(a.getSnapshot().matches("finalized")).toBe(true);
  });
});

describe("amendment-without-meeting (compound `finalized` substates)", () => {
  function finalize(): ReturnType<typeof spawn> {
    const a = spawn({ participants: fullParticipants() });
    a.send({ type: "send_notice", sentAt: "t1", actorPersonId: "p1" });
    a.send({ type: "convene_meeting", conveneAt: "t2", actorPersonId: "p1" });
    a.send({ type: "consensus_reached", at: "t3", actorPersonId: "p1" });
    a.send({ type: "sign_agreement", at: "t4", actorPersonId: "p1" });
    a.send({
      type: "record_meeting",
      recordedAt: "t4b",
      actorPersonId: "p1",
      specialFactors: allSpecialFactors(),
    });
    a.send({
      type: "compile_deliberations",
      at: "t5",
      actorPersonId: "p1",
    });
    return a;
  }

  it("green-zone amendment admitted → finalized.amendment_drafting; draft timestamp set", () => {
    const a = finalize();
    expect(stringifyState(a.getSnapshot().value)).toBe("finalized.locked");
    a.send({
      type: "amend_without_meeting",
      at: "t6",
      actorPersonId: "p1",
      scopeDiff: {
        fields: [
          {
            kind: "accommodation_add",
            field: "accommodations[3]",
            from: null,
            to: "extra time",
          },
        ],
      },
    });
    expect(stringifyState(a.getSnapshot().value)).toBe(
      "finalized.amendment_drafting",
    );
    expect(a.getSnapshot().matches("finalized")).toBe(true);
    expect(a.getSnapshot().context.amendmentDraftStartedAt).toBe("t6");
  });

  it("red-zone amendment refused (stays finalized but no draft timestamp)", () => {
    const a = finalize();
    a.send({
      type: "amend_without_meeting",
      at: "t6",
      actorPersonId: "p1",
      scopeDiff: {
        fields: [
          {
            kind: "placement_change",
            field: "placement",
            from: "mainstream",
            to: "self_contained",
          },
        ],
      },
    });
    expect(a.getSnapshot().context.amendmentDraftStartedAt).toBeUndefined();
  });

  it("sign_amendment: drafting → amendment_signed → auto → locked; timestamp set", () => {
    const a = finalize();
    a.send({
      type: "amend_without_meeting",
      at: "t6",
      actorPersonId: "p1",
      scopeDiff: {
        fields: [
          {
            kind: "service_location",
            field: "services[0].location",
            from: "room A",
            to: "room B",
          },
        ],
      },
    });
    a.send({ type: "sign_amendment", at: "t7", actorPersonId: "p1" });
    // amendment_signed auto-transitions back to locked (distribution step).
    expect(stringifyState(a.getSnapshot().value)).toBe("finalized.locked");
    expect(a.getSnapshot().matches("finalized")).toBe(true);
    expect(a.getSnapshot().context.amendmentSignedAt).toBe("t7");
  });

  it("revoke_amendment: drafting → locked; revoke timestamp set", () => {
    const a = finalize();
    a.send({
      type: "amend_without_meeting",
      at: "t6",
      actorPersonId: "p1",
      scopeDiff: {
        fields: [
          {
            kind: "present_levels",
            field: "presentLevels",
            from: "old",
            to: "new",
          },
        ],
      },
    });
    expect(stringifyState(a.getSnapshot().value)).toBe(
      "finalized.amendment_drafting",
    );
    a.send({
      type: "revoke_amendment",
      at: "t7",
      actorPersonId: "parent-1",
      reason: "parent withdrew agreement",
    });
    expect(stringifyState(a.getSnapshot().value)).toBe("finalized.locked");
    expect(a.getSnapshot().matches("finalized")).toBe(true);
    expect(a.getSnapshot().context.amendmentRevokedAt).toBe("t7");
  });

  it("sign_amendment from locked (without a draft) is ignored", () => {
    const a = finalize();
    expect(stringifyState(a.getSnapshot().value)).toBe("finalized.locked");
    a.send({ type: "sign_amendment", at: "t6", actorPersonId: "p1" });
    expect(stringifyState(a.getSnapshot().value)).toBe("finalized.locked");
    expect(a.getSnapshot().context.amendmentSignedAt).toBeUndefined();
  });

  it("matches() resolves all ancestor names from a child substate", () => {
    const a = finalize();
    a.send({
      type: "amend_without_meeting",
      at: "t6",
      actorPersonId: "p1",
      scopeDiff: {
        fields: [
          {
            kind: "accommodation_add",
            field: "accommodations[0]",
            from: null,
            to: "x",
          },
        ],
      },
    });
    const snap = a.getSnapshot();
    expect(snap.matches("finalized")).toBe(true);
    expect(snap.matches({ finalized: "amendment_drafting" })).toBe(true);
    expect(snap.matches({ finalized: "locked" })).toBe(false);
  });
});

describe("state-string helpers", () => {
  it("stringifyState collapses atomic value to itself", () => {
    expect(stringifyState("proposed")).toBe("proposed");
  });

  it("stringifyState collapses compound value to dotted leaf", () => {
    expect(stringifyState({ finalized: "amendment_drafting" })).toBe(
      "finalized.amendment_drafting",
    );
  });

  it("topLevelState strips nested child path", () => {
    expect(topLevelState("finalized.locked")).toBe("finalized");
    expect(topLevelState({ finalized: "amendment_drafting" })).toBe(
      "finalized",
    );
    expect(topLevelState("in_meeting")).toBe("in_meeting");
  });
});

describe("replayARDLifecycle — audit-event replay", () => {
  it("happy path replay terminates at finalized", () => {
    const r = replayARDLifecycle({
      meetingId: "m-1",
      subtype: "annual",
      initialContext: { participants: fullParticipants() },
      events: [
        { action: "ard.notice_sent", at: "t1", actorPersonId: "p1" },
        { action: "ard.convened", at: "t2", actorPersonId: "p1" },
        { action: "ard.consensus_reached", at: "t3", actorPersonId: "p1" },
        { action: "ard.signed", at: "t4", actorPersonId: "p1" },
        {
          action: "ard.recorded",
          at: "t4b",
          actorPersonId: "p1",
          metadata: { specialFactors: allSpecialFactors() },
        },
        { action: "ard.finalized", at: "t5", actorPersonId: "p1" },
      ],
    });
    expect(r.state).toBe("finalized.locked");
    expect(r.ignored).toHaveLength(0);
  });

  it("forced implementation replay terminates at finalized via forced_implementation", () => {
    const r = replayARDLifecycle({
      meetingId: "m-1",
      subtype: "annual",
      initialContext: { participants: fullParticipants({ signed: false }) },
      events: [
        { action: "ard.notice_sent", at: "t1", actorPersonId: "p1" },
        { action: "ard.convened", at: "t2", actorPersonId: "p1" },
        {
          action: "ard.disagreed",
          at: "t3",
          actorPersonId: "p1",
          metadata: { endsAt: "t4" },
        },
        { action: "ard.force_implementation", at: "t5", actorPersonId: "p1" },
        { action: "ard.finalized_forced", at: "t6", actorPersonId: "p1" },
      ],
    });
    expect(r.state).toBe("finalized.locked");
    expect(r.context.forcedImplementationAt).toBe("t5");
  });

  it("unknown audit actions are collected in ignored", () => {
    const r = replayARDLifecycle({
      meetingId: "m-1",
      subtype: "annual",
      events: [
        { action: "ard.unknown_action", at: "t1", actorPersonId: "p1" },
      ],
    });
    expect(r.state).toBe("proposed");
    expect(r.ignored).toHaveLength(1);
    expect(r.ignored[0].reason).toBe("unknown audit action");
  });
});

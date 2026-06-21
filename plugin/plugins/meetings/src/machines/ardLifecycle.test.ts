import { beforeEach, describe, expect, it } from "vitest";
import { createActor } from "xstate";
import { createTestHost } from "@plugin/runtime";
import {
  ardLifecycleMachine,
  currentStateOf,
  quorumGate,
  recordingGate,
  recessAllowed,
  type ARDContext,
} from "./ardLifecycle.js";
import meetingsPlugin, { getMeetingsStore } from "../index.js";

beforeEach(() => {
  getMeetingsStore().reset();
});

/** Minimal context for a freshly-proposed meeting. */
function baseContext(overrides: Partial<ARDContext> = {}): Partial<ARDContext> {
  return {
    requiredRoles: ["parent", "special_ed_teacher", "lea_representative"],
    participants: [],
    knownFactorIds: ["communication", "behavior"],
    gateBypass: { quorum: false, recording: false, factors: false },
    ...overrides,
  };
}

describe("ardLifecycleMachine — state graph", () => {
  it("starts in 'proposed'", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: baseContext(),
    }).start();
    expect(actor.getSnapshot().value).toBe("proposed");
  });

  it("proposed → notice_pending via send_notice", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: baseContext(),
    }).start();
    actor.send({ type: "send_notice", at: "2026-05-21T00:00:00Z" });
    expect(actor.getSnapshot().value).toBe("notice_pending");
    expect(actor.getSnapshot().context.noticeSentAt).toBe(
      "2026-05-21T00:00:00Z",
    );
  });

  it("proposed → in_meeting via waive_5_day_notice", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: baseContext(),
    }).start();
    actor.send({ type: "waive_5_day_notice", at: "2026-05-21T00:00:00Z" });
    expect(actor.getSnapshot().value).toBe("in_meeting");
  });

  it("notice_pending → in_meeting blocked when quorum missing", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: baseContext(),
    }).start();
    actor.send({ type: "send_notice", at: "t1" });
    actor.send({ type: "convene_meeting", at: "t2" });
    // No participants → quorum fails → stays in notice_pending.
    expect(actor.getSnapshot().value).toBe("notice_pending");
  });

  it("notice_pending → in_meeting after attendance covers required roles", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: baseContext(),
    }).start();
    actor.send({ type: "send_notice", at: "t1" });
    for (const role of [
      "parent",
      "special_ed_teacher",
      "lea_representative",
    ] as const) {
      actor.send({
        type: "record_attendance",
        participant: {
          personId: `p_${role}`,
          requiredRole: role,
          attendedAt: "t2",
        },
      });
    }
    actor.send({ type: "convene_meeting", at: "t3" });
    expect(actor.getSnapshot().value).toBe("in_meeting");
  });

  it("quorum bypass flag lets convene through despite missing attendance", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: baseContext({
        gateBypass: { quorum: true, recording: false, factors: false },
      }),
    }).start();
    actor.send({ type: "send_notice", at: "t1" });
    actor.send({ type: "convene_meeting", at: "t2" });
    expect(actor.getSnapshot().value).toBe("in_meeting");
  });

  it("in_meeting → reconciled via consensus_reached", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: baseContext({
        gateBypass: { quorum: true, recording: false, factors: false },
      }),
    }).start();
    actor.send({ type: "send_notice", at: "t1" });
    actor.send({ type: "convene_meeting", at: "t2" });
    actor.send({ type: "consensus_reached" });
    expect(actor.getSnapshot().value).toBe("reconciled");
  });

  it("in_meeting → recess_pending blocked under active physical danger", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: baseContext({
        activePhysicalDanger: true,
        gateBypass: { quorum: true, recording: false, factors: false },
      }),
    }).start();
    actor.send({ type: "send_notice", at: "t1" });
    actor.send({ type: "convene_meeting", at: "t2" });
    actor.send({
      type: "disagree",
      startedAt: "t3",
      endsAt: "t4",
    });
    expect(actor.getSnapshot().value).toBe("in_meeting");
  });

  it("in_meeting → recess_pending → forced_implementation → finalized.locked", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: baseContext({
        gateBypass: { quorum: true, recording: false, factors: false },
      }),
    }).start();
    actor.send({ type: "send_notice", at: "t1" });
    actor.send({ type: "convene_meeting", at: "t2" });
    actor.send({ type: "disagree", startedAt: "t3", endsAt: "t4" });
    expect(actor.getSnapshot().value).toBe("recess_pending");
    actor.send({ type: "force_implementation", at: "t5" });
    expect(actor.getSnapshot().value).toBe("forced_implementation");
    actor.send({ type: "finalize_forced", at: "t6" });
    expect(actor.getSnapshot().value).toEqual({ finalized: "locked" });
  });

  it("reconciled → adjourned_recording → finalized via factors + signatures", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: baseContext({
        gateBypass: { quorum: true, recording: false, factors: false },
      }),
    }).start();
    actor.send({ type: "send_notice", at: "t1" });
    actor.send({ type: "convene_meeting", at: "t2" });
    actor.send({ type: "consensus_reached" });
    actor.send({ type: "sign_agreement", at: "t3" });
    // adjourned_recording is parallel — value is an object with
    // factors + signatures regions.
    const v = actor.getSnapshot().value;
    expect(typeof v).toBe("object");
    // Mark factors complete.
    actor.send({
      type: "record_meeting",
      specialFactors: { communication: true, behavior: true },
    });
    // Mark signatures complete.
    actor.send({ type: "signatures_complete" });
    expect(actor.getSnapshot().value).toEqual({ finalized: "locked" });
  });

  it("currentStateOf collapses parallel + compound values into dotted leaves", () => {
    const actor = createActor(ardLifecycleMachine, {
      input: baseContext({
        gateBypass: { quorum: true, recording: false, factors: false },
      }),
    }).start();
    actor.send({ type: "send_notice", at: "t1" });
    actor.send({ type: "convene_meeting", at: "t2" });
    actor.send({ type: "consensus_reached" });
    actor.send({ type: "sign_agreement", at: "t3" });
    actor.send({
      type: "record_meeting",
      specialFactors: { communication: true, behavior: true },
    });
    actor.send({ type: "signatures_complete" });
    expect(currentStateOf(actor.getSnapshot())).toBe("finalized_locked");
  });
});

describe("ardLifecycleMachine — standalone guards", () => {
  it("quorumGate returns ok when every required role is attended", () => {
    const ctx: ARDContext = {
      noticeSentAt: undefined,
      noticeWaiverSignedAt: undefined,
      scheduledAt: undefined,
      heldAt: undefined,
      recessStartedAt: undefined,
      recessEndsAt: undefined,
      recessWaivedAt: undefined,
      forcedImplementationAt: undefined,
      finalizedAt: undefined,
      specialFactorsConsidered: {},
      recorderNotes: undefined,
      activePhysicalDanger: false,
      expellableOffense: false,
      requiredRoles: ["parent"],
      participants: [
        { personId: "p1", requiredRole: "parent", attendedAt: "t1" },
      ],
      knownFactorIds: ["communication"],
      gateBypass: { quorum: false, recording: false, factors: false },
    };
    expect(quorumGate(ctx).ok).toBe(true);
  });

  it("quorumGate reports the missing role", () => {
    const ctx: ARDContext = {
      noticeSentAt: undefined,
      noticeWaiverSignedAt: undefined,
      scheduledAt: undefined,
      heldAt: undefined,
      recessStartedAt: undefined,
      recessEndsAt: undefined,
      recessWaivedAt: undefined,
      forcedImplementationAt: undefined,
      finalizedAt: undefined,
      specialFactorsConsidered: {},
      recorderNotes: undefined,
      activePhysicalDanger: false,
      expellableOffense: false,
      requiredRoles: ["parent", "special_ed_teacher"],
      participants: [
        { personId: "p1", requiredRole: "parent", attendedAt: "t1" },
      ],
      knownFactorIds: ["communication"],
      gateBypass: { quorum: false, recording: false, factors: false },
    };
    const r = quorumGate(ctx);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("special_ed_teacher");
  });

  it("recordingGate fails when a factor is unmarked", () => {
    const ctx: ARDContext = {
      noticeSentAt: undefined,
      noticeWaiverSignedAt: undefined,
      scheduledAt: undefined,
      heldAt: undefined,
      recessStartedAt: undefined,
      recessEndsAt: undefined,
      recessWaivedAt: undefined,
      forcedImplementationAt: undefined,
      finalizedAt: undefined,
      specialFactorsConsidered: { communication: true },
      recorderNotes: undefined,
      activePhysicalDanger: false,
      expellableOffense: false,
      requiredRoles: ["parent"],
      participants: [
        {
          personId: "p1",
          requiredRole: "parent",
          signatureAt: "t1",
          agreement: "agree",
        },
      ],
      knownFactorIds: ["communication", "behavior"],
      gateBypass: { quorum: false, recording: false, factors: false },
    };
    const r = recordingGate(ctx);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("behavior");
  });

  it("recessAllowed denies under expellable offense", () => {
    const ctx: ARDContext = {
      noticeSentAt: undefined,
      noticeWaiverSignedAt: undefined,
      scheduledAt: undefined,
      heldAt: undefined,
      recessStartedAt: undefined,
      recessEndsAt: undefined,
      recessWaivedAt: undefined,
      forcedImplementationAt: undefined,
      finalizedAt: undefined,
      specialFactorsConsidered: {},
      recorderNotes: undefined,
      activePhysicalDanger: false,
      expellableOffense: true,
      requiredRoles: [],
      participants: [],
      knownFactorIds: [],
      gateBypass: { quorum: false, recording: false, factors: false },
    };
    const r = recessAllowed(ctx);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("expellable");
  });
});

describe("ardLifecycleMachine — plugin contribution", () => {
  it("registers the qualified machine name in the host", async () => {
    const { host } = await createTestHost({
      plugins: [meetingsPlugin],
      layers: [["base", {}]],
    });
    expect(host.stateMachineRegistry.ids()).toContain(
      "meetings.ardLifecycle",
    );
  });

  it("createOrRestore + sendAndPersist round-trips through the snapshot store", async () => {
    const { host } = await createTestHost({
      plugins: [meetingsPlugin],
      layers: [["base", {}]],
    });
    const store = getMeetingsStore().ardSnapshots;
    const meetingId = "m1";
    const actor = await host.stateMachineRegistry.createOrRestore(
      "meetings.ardLifecycle",
      meetingId,
      store,
    );
    expect(actor.getSnapshot().value).toBe("proposed");
    await host.stateMachineRegistry.sendAndPersist(
      actor,
      { type: "send_notice", at: "t1" },
      meetingId,
      store,
    );
    expect(actor.getSnapshot().value).toBe("notice_pending");

    // Simulate process restart: re-hydrate against the saved snapshot.
    const restored = await host.stateMachineRegistry.createOrRestore(
      "meetings.ardLifecycle",
      meetingId,
      store,
    );
    expect(restored.getSnapshot().value).toBe("notice_pending");
    expect(restored.getSnapshot().context.noticeSentAt).toBe("t1");
  });
});

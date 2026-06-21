import { beforeEach, describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import { definePlugin, identityApiRef, type Persona } from "@plugin/core";
import meetingsPlugin, {
  getMeetingsStore,
  type CreateMeetingOutput,
  type MeetingStateChangedOutput,
} from "./index.js";
import { caseManagerships, familyMemberships as familyMembershipsTable } from "./tables.js";
import type { AddStudentOutput } from "./apiRefs.js";

/** Identity stub used by the iter-72 admin-gate tests. The handler
 *  for meetings.addStudent reads identityApiRef via ctx.api.getOptional
 *  to enforce defense-in-depth; the registry-level test fixture needs
 *  to provide an impl so the gate has something to compare against. */
function identityStub(persona: Persona | undefined) {
  return definePlugin({
    id: "test-identity",
    version: "0.0.0",
    contributes: { apiRefs: [identityApiRef] },
    activate(ctx) {
      ctx.api.register(identityApiRef, {
        getActivePersona: () => Promise.resolve(persona),
        listAvailablePersonas: () =>
          Promise.resolve(persona !== undefined ? [persona] : []),
      });
    },
  });
}

beforeEach(() => {
  getMeetingsStore().reset();
});

/**
 * Iter 10 (IEP product loop): test helper that seeds the (cm1, s1)
 * CASE_MANAGES relationship row + provides a default principal-
 * resolver returning cm1. Both are required so the newly-promoted
 * named policies (meetings.invite + meetings.sendNotice) pass at
 * runtime in these tests.
 *
 * Tests that exercise denial behavior should override the
 * `principal` per-call (or use a different cm without the edge).
 */
async function bootedHost() {
  const fixture = await createTestHost({
    plugins: [meetingsPlugin],
    layers: [["base", {}]],
  });
  // Iter 10: seed (cm1, s1) into case_managerships so the
  // meetings.CASE_MANAGES projection returns it when policies
  // query the target student. Tests that fire CASE_MANAGES-gated
  // actions ALSO need to pass `principal: CM_PRINCIPAL` per-call
  // (no host-level principalResolver in this test fixture yet).
  type DrizzleClient = {
    insert: (t: typeof caseManagerships) => {
      values: (row: { id: string; personId: string; studentId: string }) => Promise<unknown>;
    };
  };
  await (fixture.dbClient as DrizzleClient).insert(caseManagerships).values({
    id: "test-cm-s1",
    personId: "cm1",
    studentId: "s1",
  });
  return fixture;
}

const CM_PRINCIPAL = { personId: "cm1", kind: "case_manager" } as const;

describe("plugin-meetings server actions — happy path", () => {
  it("createMeeting persists a new proposed meeting", async () => {
    const { host } = await bootedHost();
    const result = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      {
        studentId: "s1",
        requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      },
      { actor: "cm1" },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error();
    expect(result.value.state).toBe("proposed");
    expect(result.value.meetingId).toMatch(/^meet_/);
    const m = getMeetingsStore().getMeeting(result.value.meetingId);
    expect(m?.studentId).toBe("s1");
    expect(m?.requiredRoles).toEqual([
      "parent",
      "lea_representative",
      "special_ed_teacher",
    ]);
  });

  it("invite + recordAttendance build a quorum that convenes the meeting", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      {
        studentId: "s1",
        requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    const meetingId = created.value.meetingId;

    await host.serverActionRegistry.run(
      "meetings.sendNotice",
      { meetingId },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    expect(getMeetingsStore().getMeeting(meetingId)?.state).toBe(
      "notice_pending",
    );

    // Record attendance for every required role.
    for (const role of [
      "parent",
      "lea_representative",
      "special_ed_teacher",
    ] as const) {
      await host.serverActionRegistry.run(
        "meetings.invite",
        { meetingId, personId: `p_${role}`, requiredRole: role },
        { actor: "cm1", principal: CM_PRINCIPAL },
      );
      await host.serverActionRegistry.run(
        "meetings.recordAttendance",
        { meetingId, personId: `p_${role}`, requiredRole: role },
        { actor: "cm1" },
      );
    }

    const conv = await host.serverActionRegistry.run<MeetingStateChangedOutput>(
      "meetings.conveneMeeting",
      { meetingId },
      { actor: "cm1" },
    );
    expect(conv.ok).toBe(true);
    if (!conv.ok) throw new Error();
    expect(conv.value.state).toBe("in_meeting");
  });

  it("waiveNotice short-circuits proposed → in_meeting", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    const out = await host.serverActionRegistry.run<MeetingStateChangedOutput>(
      "meetings.waiveNotice",
      { meetingId: created.value.meetingId },
      { actor: "cm1" },
    );
    if (!out.ok) throw new Error();
    expect(out.value.state).toBe("in_meeting");
  });

  it("conveneMeeting fails when quorum is missing (state stays notice_pending)", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      {
        studentId: "s1",
        requiredRoles: ["parent", "lea_representative"],
      },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    await host.serverActionRegistry.run(
      "meetings.sendNotice",
      { meetingId: created.value.meetingId },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    const conv = await host.serverActionRegistry.run<MeetingStateChangedOutput>(
      "meetings.conveneMeeting",
      { meetingId: created.value.meetingId },
      { actor: "cm1" },
    );
    expect(conv.ok).toBe(true);
    if (!conv.ok) throw new Error();
    // Guard blocked → no transition → still in notice_pending.
    expect(conv.value.state).toBe("notice_pending");
  });

  it("createMeeting emits paired audit events on success", async () => {
    const { host } = await bootedHost();
    await host.serverActionRegistry.run(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    const audit = host.auditor.writer.drain();
    expect(audit.map((r) => r.outcome)).toEqual(["begin", "success"]);
    expect(audit[0]?.eventId).toBe("meetings.created");
  });

  it("iter 10 — non-case-manager personas are DENIED at sendNotice (CASE_MANAGES policy)", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    // A family persona (not cm1) tries to send the notice → policy
    // evaluates the CASE_MANAGES edge for (fam1, s1); none seeded;
    // returns deny. Meeting state stays "proposed".
    const denied = await host.serverActionRegistry.run(
      "meetings.sendNotice",
      { meetingId: created.value.meetingId },
      {
        actor: "fam1",
        principal: { personId: "fam1", kind: "family" },
      },
    );
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.error).toMatch(/^policy:/);
    expect(getMeetingsStore().getMeeting(created.value.meetingId)?.state).toBe(
      "proposed",
    );
  });

  it("iter 13 — recordDecision persists a decision authored by the case manager", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    const meetingId = created.value.meetingId;

    const decisionResult = await host.serverActionRegistry.run<{
      decisionId: string;
      meetingId: string;
      createdAt: string;
    }>(
      "meetings.recordDecision",
      {
        meetingId,
        body: "Team agreed to add 30 min/wk of OT.",
        topic: "proposed action",
      },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    expect(decisionResult.ok).toBe(true);
    if (!decisionResult.ok) throw new Error();
    expect(decisionResult.value.decisionId).toMatch(/^dec_/);
    expect(getMeetingsStore().listDecisions(meetingId)).toHaveLength(1);
    expect(getMeetingsStore().listDecisions(meetingId)[0]?.body).toContain(
      "30 min/wk",
    );
    expect(getMeetingsStore().listDecisions(meetingId)[0]?.topic).toBe(
      "proposed action",
    );
    expect(getMeetingsStore().listDecisions(meetingId)[0]?.authorPersonId).toBe(
      "cm1",
    );
  });

  it("iter 13 — recordDecision rejects empty body (input validation)", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    const r = await host.serverActionRegistry.run(
      "meetings.recordDecision",
      { meetingId: created.value.meetingId, body: "   " },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/body must be non-empty/);
  });

  it("iter 13.5 — scheduleMeeting stamps scheduledAt on the meeting (CASE_MANAGES happy path)", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    const meetingId = created.value.meetingId;
    const slotAt = "2026-06-05T14:00:00.000Z";
    const result = await host.serverActionRegistry.run<{
      meetingId: string;
      scheduledAt: string;
    }>(
      "meetings.scheduleMeeting",
      { meetingId, scheduledAt: slotAt },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error();
    expect(result.value.scheduledAt).toBe(slotAt);
    expect(getMeetingsStore().getMeeting(meetingId)?.scheduledAt).toBe(slotAt);
    // State stays `proposed` — schedule is just an attribute write.
    expect(getMeetingsStore().getMeeting(meetingId)?.state).toBe("proposed");
  });

  it("iter 13.5 — scheduleMeeting rejects malformed scheduledAt", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    const r = await host.serverActionRegistry.run(
      "meetings.scheduleMeeting",
      { meetingId: created.value.meetingId, scheduledAt: "not-a-date" },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/valid ISO timestamp/);
  });

  it("iter 13.5 — non-case-manager personas are DENIED at scheduleMeeting", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    const denied = await host.serverActionRegistry.run(
      "meetings.scheduleMeeting",
      {
        meetingId: created.value.meetingId,
        scheduledAt: "2026-06-05T14:00:00.000Z",
      },
      { actor: "fam1", principal: { personId: "fam1", kind: "family" } },
    );
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.error).toMatch(/^policy:/);
  });

  it("iter 14 — reachConsensus auto-drafts a PWN from the meeting's recorded decisions", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    const meetingId = created.value.meetingId;

    // Record two decisions, one per PWN-relevant topic, plus an
    // untagged note that should NOT appear in the auto-drafted PWN.
    for (const decision of [
      { body: "Add 30 min/week of OT.", topic: "proposed action" },
      {
        body: "Recent assessment shows fine-motor needs.",
        topic: "explanation",
      },
      { body: "Pulled from gen-ed math.", topic: "other options" },
      { body: "Parent appreciated the data.", topic: "team note" },
    ]) {
      const r = await host.serverActionRegistry.run(
        "meetings.recordDecision",
        { meetingId, ...decision },
        { actor: "cm1", principal: CM_PRINCIPAL },
      );
      expect(r.ok).toBe(true);
    }

    // Drive ARD through to reconciled.
    for (const event of [
      "meetings.sendNotice",
      "meetings.conveneMeeting",
    ]) {
      const r = await host.serverActionRegistry.run(
        event,
        { meetingId },
        { actor: "cm1", principal: CM_PRINCIPAL },
      );
      expect(r.ok).toBe(true);
    }
    const consensus = await host.serverActionRegistry.run(
      "meetings.reachConsensus",
      { meetingId },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    expect(consensus.ok).toBe(true);

    // Auto-draft is fire-and-forget; let the bridge call settle.
    await new Promise((r) => setTimeout(r, 25));

    const pwns = getMeetingsStore().listPwns(meetingId);
    expect(pwns).toHaveLength(1);
    expect(pwns[0]?.createdBy).toBe("meetings-bridge");
  });

  it("iter 18.5 — recordSignature passes for CASE_MANAGES (any-combinator branch 1)", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    const r = await host.serverActionRegistry.run(
      "meetings.recordSignature",
      {
        meetingId: created.value.meetingId,
        personId: "anyone",
        agreement: "agree",
      },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    expect(r.ok).toBe(true);
  });

  it("iter 18.5 — recordSignature passes for an unrelated edge type via the any combinator (PARENTS branch)", async () => {
    const { host, dbClient } = await bootedHost();
    // Seed (fam1, s1) PARENTS edge in addition to the (cm1, s1)
    // CASE_MANAGES already in bootedHost.
    type DrizzleClient = {
      insert: (t: unknown) => {
        values: (row: { id: string; personId: string; studentId: string }) => Promise<unknown>;
      };
    };
    await (dbClient as DrizzleClient).insert(familyMembershipsTable).values({
      id: "test-fam-s1",
      personId: "fam1",
      studentId: "s1",
    });
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    const r = await host.serverActionRegistry.run(
      "meetings.recordSignature",
      {
        meetingId: created.value.meetingId,
        personId: "fam1",
        agreement: "agree",
      },
      { actor: "fam1", principal: { personId: "fam1", kind: "family" } },
    );
    expect(r.ok).toBe(true);
  });

  it("iter 18.5 — recordSignature DENIES a persona with no qualifying edge", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    const denied = await host.serverActionRegistry.run(
      "meetings.recordSignature",
      {
        meetingId: created.value.meetingId,
        personId: "fam1",
        agreement: "agree",
      },
      { actor: "aud1", principal: { personId: "aud1", kind: "auditor" } },
    );
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.error).toMatch(/^policy:/);
  });

  it("iter 14 — non-case-manager personas are DENIED at reachConsensus", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    const denied = await host.serverActionRegistry.run(
      "meetings.reachConsensus",
      { meetingId: created.value.meetingId },
      { actor: "fam1", principal: { personId: "fam1", kind: "family" } },
    );
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.error).toMatch(/^policy:/);
  });

  it("iter 13 — non-case-manager personas are DENIED at recordDecision (CASE_MANAGES policy)", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    const denied = await host.serverActionRegistry.run(
      "meetings.recordDecision",
      { meetingId: created.value.meetingId, body: "Sneaky note from a parent." },
      { actor: "fam1", principal: { personId: "fam1", kind: "family" } },
    );
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.error).toMatch(/^policy:/);
    // Zero decisions were persisted.
    expect(getMeetingsStore().listDecisions(created.value.meetingId)).toHaveLength(0);
  });

  it("iter 10 — non-case-manager personas are DENIED at invite (CASE_MANAGES policy)", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    const denied = await host.serverActionRegistry.run(
      "meetings.invite",
      {
        meetingId: created.value.meetingId,
        personId: "evil-injected",
        requiredRole: "parent",
      },
      {
        actor: "fam1",
        principal: { personId: "fam1", kind: "family" },
      },
    );
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.error).toMatch(/^policy:/);
  });

  it("considerFactor stamps the factor + advances the actor", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    const meetingId = created.value.meetingId;
    const result = await host.serverActionRegistry.run(
      "meetings.considerFactor",
      { meetingId, factorId: "communication", considered: true },
      { actor: "cm1" },
    );
    expect(result.ok).toBe(true);
  });
});

describe("plugin-meetings server actions — input validation", () => {
  it("rejects createMeeting with no required roles", async () => {
    const { host } = await bootedHost();
    const r = await host.serverActionRegistry.run(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: [] },
      { actor: "cm1" },
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/requiredRoles must be a non-empty/);
  });

  it("rejects sendNotice with no meetingId", async () => {
    const { host } = await bootedHost();
    const r = await host.serverActionRegistry.run(
      "meetings.sendNotice",
      { meetingId: "" },
      { actor: "cm1" },
    );
    expect(r.ok).toBe(false);
  });

  it("rejects sendNotice against an unknown meeting (handler-side error)", async () => {
    const { host } = await bootedHost();
    const r = await host.serverActionRegistry.run(
      "meetings.sendNotice",
      { meetingId: "doesnt-exist" },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    expect(r.ok).toBe(false);
    // Iter 10: the policy stage's normalize runs first (resolves
    // studentId from meetingId) and throws "meeting <id> not
    // found"; the registry wraps it as "policy: normalize: …".
    // Either layer's framing matches.
    if (!r.ok) expect(r.error).toMatch(/meeting.*not found/);
  });

  it("considerFactor requires considered to be boolean", async () => {
    const { host } = await bootedHost();
    const r = await host.serverActionRegistry.run(
      "meetings.considerFactor",
      { meetingId: "m1", factorId: "x", considered: "yes" },
      { actor: "cm1" },
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/considered must be boolean/);
  });
});

describe("plugin-meetings — persistence", () => {
  it("ARD snapshot survives a fresh actor instantiation", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: "s1", requiredRoles: ["parent"] },
      { actor: "cm1" },
    );
    if (!created.ok) throw new Error();
    await host.serverActionRegistry.run(
      "meetings.waiveNotice",
      { meetingId: created.value.meetingId },
      { actor: "cm1" },
    );
    const store = getMeetingsStore();
    // Simulate restart: rehydrate the actor independently and check
    // the persisted state.
    const fresh = await host.stateMachineRegistry.createOrRestore(
      "meetings.ardLifecycle",
      created.value.meetingId,
      store.ardSnapshots,
    );
    expect(fresh.getSnapshot().value).toBe("in_meeting");
  });
});

describe("plugin-meetings.addStudent — iter 72 admin provisioning", () => {
  it("happy path: creates student + first guardian atomically; both rows visible after", async () => {
    const adminIdentity = identityStub({
      id: "adm1",
      kind: "administrator",
      displayName: "Avery Singh",
    });
    const { host } = await createTestHost({
      plugins: [adminIdentity, meetingsPlugin],
      layers: [["base", {}]],
    });
    const result = await host.serverActionRegistry.run<AddStudentOutput>(
      "meetings.addStudent",
      {
        id: "s-maya-lopez-abc",
        firstName: "Maya",
        lastName: "Lopez",
        dateOfBirth: "2015-08-12",
        grade: "5",
        homeLanguage: "Spanish",
        guardianPersonId: "fam1",
      },
      { actor: "adm1" },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error();
    expect(result.value.studentId).toBe("s-maya-lopez-abc");
    expect(result.value.guardianMembershipId).toMatch(/^fam-s-maya-lopez-abc-/);

    const store = getMeetingsStore();
    const student = store.getStudent("s-maya-lopez-abc");
    expect(student).toBeDefined();
    expect(student?.firstName).toBe("Maya");
    expect(student?.dateOfBirth).toBe("2015-08-12");
    const families = store.listFamilyMemberships("s-maya-lopez-abc");
    expect(families).toHaveLength(1);
    expect(families[0]?.personId).toBe("fam1");
    expect(families[0]?.studentId).toBe("s-maya-lopez-abc");
  });

  it("non-administrator personas are refused (defense-in-depth handler gate)", async () => {
    const cmIdentity = identityStub({
      id: "cm1",
      kind: "case_manager",
      displayName: "Casey Liu",
    });
    const { host } = await createTestHost({
      plugins: [cmIdentity, meetingsPlugin],
      layers: [["base", {}]],
    });
    const result = await host.serverActionRegistry.run<AddStudentOutput>(
      "meetings.addStudent",
      {
        id: "s-x",
        firstName: "X",
        lastName: "Y",
        dateOfBirth: "2014-01-01",
        grade: "6",
        homeLanguage: "English",
        guardianPersonId: "fam1",
      },
      { actor: "cm1" },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("only administrators");
    }
    // Defense-in-depth proof: store has zero rows.
    expect(getMeetingsStore().getStudent("s-x")).toBeUndefined();
    expect(getMeetingsStore().listFamilyMemberships("s-x")).toEqual([]);
  });

  it("rejects when identity api is not registered (no impl found)", async () => {
    const { host } = await createTestHost({
      plugins: [meetingsPlugin],
      layers: [["base", {}]],
    });
    const result = await host.serverActionRegistry.run<AddStudentOutput>(
      "meetings.addStudent",
      {
        id: "s-x",
        firstName: "X",
        lastName: "Y",
        dateOfBirth: "2014-01-01",
        grade: "6",
        homeLanguage: "English",
        guardianPersonId: "fam1",
      },
      { actor: "anyone" },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("identity api not registered");
    }
  });

  it("duplicate student id throws; transaction rolls back the guardian link", async () => {
    const adminIdentity = identityStub({
      id: "adm1",
      kind: "administrator",
      displayName: "Avery Singh",
    });
    const { host } = await createTestHost({
      plugins: [adminIdentity, meetingsPlugin],
      layers: [["base", {}]],
    });
    const input = {
      id: "s-dup",
      firstName: "A",
      lastName: "B",
      dateOfBirth: "2014-01-01",
      grade: "6",
      homeLanguage: "English",
      guardianPersonId: "fam1",
    };
    const first = await host.serverActionRegistry.run<AddStudentOutput>(
      "meetings.addStudent",
      input,
      { actor: "adm1" },
    );
    expect(first.ok).toBe(true);
    const second = await host.serverActionRegistry.run<AddStudentOutput>(
      "meetings.addStudent",
      input,
      { actor: "adm1" },
    );
    expect(second.ok).toBe(false);
    // Atomic invariant: only ONE family-membership row, not two.
    const families = getMeetingsStore().listFamilyMemberships("s-dup");
    expect(families).toHaveLength(1);
  });

  it("rejects bad date-of-birth format (input validation)", async () => {
    const adminIdentity = identityStub({
      id: "adm1",
      kind: "administrator",
      displayName: "Avery Singh",
    });
    const { host } = await createTestHost({
      plugins: [adminIdentity, meetingsPlugin],
      layers: [["base", {}]],
    });
    const result = await host.serverActionRegistry.run<AddStudentOutput>(
      "meetings.addStudent",
      {
        id: "s-bad-dob",
        firstName: "A",
        lastName: "B",
        dateOfBirth: "not-a-date",
        grade: null,
        homeLanguage: "English",
        guardianPersonId: "fam1",
      },
      { actor: "adm1" },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("input validation failed");
      expect(result.error).toContain("dateOfBirth");
    }
  });

  it("emits a begin + success audit pair carrying studentId + guardianMembershipId", async () => {
    const adminIdentity = identityStub({
      id: "adm1",
      kind: "administrator",
      displayName: "Avery Singh",
    });
    const { host } = await createTestHost({
      plugins: [adminIdentity, meetingsPlugin],
      layers: [["base", {}]],
    });
    await host.serverActionRegistry.run(
      "meetings.addStudent",
      {
        id: "s-audit",
        firstName: "Audit",
        lastName: "Test",
        dateOfBirth: "2013-05-21",
        grade: "7",
        homeLanguage: "English",
        guardianPersonId: "fam1",
      },
      { actor: "adm1" },
    );
    const records = host.auditor.writer.drain();
    expect(records.map((r) => r.outcome)).toEqual(["begin", "success"]);
    expect(records[0]?.eventId).toBe("meetings.student_added");
    expect(records[0]?.meta?.["studentId"]).toBe("s-audit");
    expect(records[0]?.meta?.["guardianPersonId"]).toBe("fam1");
  });

  it("listStudents returns the unfiltered roster with guardianPersonIds", async () => {
    const adminIdentity = identityStub({
      id: "adm1",
      kind: "administrator",
      displayName: "Avery Singh",
    });
    const { host } = await createTestHost({
      plugins: [adminIdentity, meetingsPlugin],
      layers: [["base", {}]],
    });
    await host.serverActionRegistry.run(
      "meetings.addStudent",
      {
        id: "s-roster",
        firstName: "Roster",
        lastName: "Test",
        dateOfBirth: "2012-11-30",
        grade: "8",
        homeLanguage: "English",
        guardianPersonId: "fam2",
      },
      { actor: "adm1" },
    );
    const { meetingsApiRef } = await import("./apiRefs.js");
    const api = host.apiRegistry.get(meetingsApiRef);
    const students = api.listStudents();
    expect(students.find((s) => s.id === "s-roster")).toBeDefined();
    expect(
      students.find((s) => s.id === "s-roster")?.guardianPersonIds,
    ).toEqual(["fam2"]);
  });
});

// Quiet the unused-import warning for tests that don't reference it
// directly — familyMembershipsTable is used in the existing iter-19
// CASE_MANAGES setup helper at the top of the file.
void familyMembershipsTable;

describe("plugin-meetings — iter 73 relationship-link actions", () => {
  async function seededHost() {
    const adminIdentity = identityStub({
      id: "adm1",
      kind: "administrator",
      displayName: "Avery Singh",
    });
    const fixture = await createTestHost({
      plugins: [adminIdentity, meetingsPlugin],
      layers: [["base", {}]],
    });
    // Seed a student so the cross-existence check passes.
    await fixture.host.serverActionRegistry.run(
      "meetings.addStudent",
      {
        id: "s-maya",
        firstName: "Maya",
        lastName: "Lopez",
        dateOfBirth: "2014-08-12",
        grade: "5",
        homeLanguage: "Spanish",
        guardianPersonId: "fam1",
      },
      { actor: "adm1" },
    );
    return fixture;
  }

  it("addCaseManagership creates a CASE_MANAGES row visible via listCaseManagerships", async () => {
    const { host } = await seededHost();
    const result = await host.serverActionRegistry.run(
      "meetings.addCaseManagership",
      { personId: "cm1", studentId: "s-maya" },
      { actor: "adm1" },
    );
    expect(result.ok).toBe(true);
    const links = getMeetingsStore().listCaseManagerships("s-maya");
    expect(links).toHaveLength(1);
    expect(links[0]?.personId).toBe("cm1");
  });

  it("addTeacherAssignment creates a TEACHES row", async () => {
    const { host } = await seededHost();
    const result = await host.serverActionRegistry.run(
      "meetings.addTeacherAssignment",
      { personId: "set1", studentId: "s-maya" },
      { actor: "adm1" },
    );
    expect(result.ok).toBe(true);
    const links = getMeetingsStore().listTeacherAssignments("s-maya");
    expect(links).toHaveLength(1);
    expect(links[0]?.personId).toBe("set1");
  });

  it("addStudentPersonaLink creates an IS_STUDENT row", async () => {
    const { host } = await seededHost();
    const result = await host.serverActionRegistry.run(
      "meetings.addStudentPersonaLink",
      { personId: "stu1", studentId: "s-maya" },
      { actor: "adm1" },
    );
    expect(result.ok).toBe(true);
    const links = getMeetingsStore().listStudentPersonaLinks("s-maya");
    expect(links).toHaveLength(1);
    expect(links[0]?.personId).toBe("stu1");
  });

  it("all three relationship actions refuse non-administrator callers", async () => {
    const cmIdentity = identityStub({
      id: "cm1",
      kind: "case_manager",
      displayName: "Casey Liu",
    });
    const { host } = await createTestHost({
      plugins: [cmIdentity, meetingsPlugin],
      layers: [["base", {}]],
    });
    for (const name of [
      "meetings.addCaseManagership",
      "meetings.addTeacherAssignment",
      "meetings.addStudentPersonaLink",
    ]) {
      const r = await host.serverActionRegistry.run(
        name,
        { personId: "cm1", studentId: "s-anywhere" },
        { actor: "cm1" },
      );
      expect(r.ok, `${name} should be denied`).toBe(false);
      if (!r.ok) {
        expect(r.error).toContain("only administrators");
      }
    }
  });

  it("addCaseManagership refuses an unknown studentId", async () => {
    const adminIdentity = identityStub({
      id: "adm1",
      kind: "administrator",
      displayName: "Avery Singh",
    });
    const { host } = await createTestHost({
      plugins: [adminIdentity, meetingsPlugin],
      layers: [["base", {}]],
    });
    const r = await host.serverActionRegistry.run(
      "meetings.addCaseManagership",
      { personId: "cm1", studentId: "s-ghost" },
      { actor: "adm1" },
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toContain("does not exist");
    }
  });

  it("relationship actions emit a paired begin + success audit", async () => {
    const { host } = await seededHost();
    host.auditor.writer.drain(); // clear the addStudent pair from the seed
    await host.serverActionRegistry.run(
      "meetings.addTeacherAssignment",
      { personId: "set1", studentId: "s-maya" },
      { actor: "adm1" },
    );
    // Filter to records for THIS action — the auditor's drain may
    // surface framework-level rows (access_control.*) too which the
    // test doesn't care about.
    const recs = host.auditor.writer
      .drain()
      .filter((r) => r.eventId === "meetings.teacher_assignment_added");
    expect(recs.map((r) => r.outcome)).toEqual(["begin", "success"]);
    expect(recs[0]?.meta?.["personId"]).toBe("set1");
    expect(recs[0]?.meta?.["studentId"]).toBe("s-maya");
  });
});

describe("plugin-meetings-config — iter 73 roleEligibility (D-0050)", () => {
  it("eligibleKindsForRole on meetingsConfigApiRef reads from the merged config", async () => {
    const meetingsConfigPlugin = (
      await import("@plugin/plugin-meetings-config")
    ).default;
    const { meetingsConfigApiRef } = await import(
      "@plugin/plugin-meetings-config"
    );
    const { host } = await createTestHost({
      plugins: [meetingsConfigPlugin],
      layers: [
        [
          "base",
          {
            roles: [
              {
                id: "lea_representative",
                required: true,
                eligibleKinds: ["administrator", "case_manager"],
              },
              {
                id: "parent",
                required: true,
                eligibleKinds: ["family"],
              },
            ],
          },
        ],
      ],
    });
    const api = host.apiRegistry.get(meetingsConfigApiRef);
    expect([...api.eligibleKindsForRole("lea_representative")]).toEqual([
      "administrator",
      "case_manager",
    ]);
    expect([...api.eligibleKindsForRole("parent")]).toEqual(["family"]);
    // Unknown role id → empty (no fallback to whole directory).
    expect(api.eligibleKindsForRole("does-not-exist")).toEqual([]);
    // listRoles surfaces id + label + required for the admin UI.
    const list = api.listRoles();
    expect(list.map((r) => r.id).sort()).toEqual([
      "lea_representative",
      "parent",
    ]);
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import meetingsPlugin, {
  getMeetingsStore,
  type AcknowledgePwnOutput,
  type AcknowledgeSafeguardsOutput,
  type CreateMeetingOutput,
  type DraftPwnOutput,
  type PresentSafeguardsOutput,
  type SendPwnOutput,
  type StartConsentOutput,
} from "./index.js";
import { caseManagerships, familyMemberships } from "./tables.js";

beforeEach(() => {
  getMeetingsStore().reset();
});

async function bootedHost() {
  const fixture = await createTestHost({
    plugins: [meetingsPlugin],
    layers: [["base", {}]],
  });
  // Iter 11 — seed (fam1, s1) into family_memberships so the
  // acknowledgePwn PARENTS-gated policy passes when the parent
  // acknowledges a PWN on their child's behalf.
  // Iter 16 — also seed (cm1, s1) into case_managerships so the
  // CASE_MANAGES-gated startConsent + reachConsensus actions pass.
  type DrizzleClient = {
    insert: (t: unknown) => {
      values: (row: { id: string; personId: string; studentId: string }) => Promise<unknown>;
    };
  };
  const c = fixture.dbClient as DrizzleClient;
  await c.insert(familyMemberships).values({
    id: "test-fam-s1",
    personId: "fam1",
    studentId: "s1",
  });
  await c.insert(caseManagerships).values({
    id: "test-cm-s1",
    personId: "cm1",
    studentId: "s1",
  });
  return fixture;
}

const FAM_PRINCIPAL = { personId: "fam1", kind: "family" } as const;
const CM_PRINCIPAL = { personId: "cm1", kind: "case_manager" } as const;

/** Create a real meeting against student s1 so PWN normalize can
 * resolve studentId from the pwn → meeting chain. */
async function createRealMeeting(host: Awaited<ReturnType<typeof bootedHost>>["host"]): Promise<string> {
  const r = await host.serverActionRegistry.run<CreateMeetingOutput>(
    "meetings.createMeeting",
    { studentId: "s1", requiredRoles: ["parent"] },
    { actor: "cm1" },
  );
  if (!r.ok) throw new Error("createMeeting failed in test helper");
  return r.value.meetingId;
}

describe("plugin-meetings sub-flow actions — pwn", () => {
  it("draftPwn creates the row + advances actor to draft", async () => {
    const { host } = await bootedHost();
    const r = await host.serverActionRegistry.run<DraftPwnOutput>(
      "meetings.draftPwn",
      {
        meetingId: "m1",
        requiredFields: ["nature", "rationale"],
      },
      { actor: "cm1" },
    );
    expect(r.ok).toBe(true);
    if (!r.ok) throw new Error();
    expect(r.value.status).toBe("draft");
    expect(getMeetingsStore().listPwns("m1")).toHaveLength(1);
  });

  it("sendPwn rejects when required fields missing; succeeds after savePwnFields", async () => {
    const { host } = await bootedHost();
    const d = await host.serverActionRegistry.run<DraftPwnOutput>(
      "meetings.draftPwn",
      { meetingId: "m1", requiredFields: ["nature"] },
      { actor: "cm1" },
    );
    if (!d.ok) throw new Error();
    const pwnId = d.value.pwnId;
    const firstSend = await host.serverActionRegistry.run(
      "meetings.sendPwn",
      { pwnId },
      { actor: "cm1" },
    );
    expect(firstSend.ok).toBe(false);
    await host.serverActionRegistry.run(
      "meetings.savePwnFields",
      { pwnId, fields: { nature: "evaluation" } },
      { actor: "cm1" },
    );
    const secondSend = await host.serverActionRegistry.run<SendPwnOutput>(
      "meetings.sendPwn",
      { pwnId },
      { actor: "cm1" },
    );
    expect(secondSend.ok).toBe(true);
    if (!secondSend.ok) throw new Error();
    expect(secondSend.value.status).toBe("sent");
  });

  it("acknowledgePwn drives to acknowledged terminal state", async () => {
    const { host } = await bootedHost();
    // Iter 11: create a real meeting so normalize can resolve
    // pwn → meeting → studentId for the PARENTS gate.
    const meetingId = await createRealMeeting(host);
    const d = await host.serverActionRegistry.run<DraftPwnOutput>(
      "meetings.draftPwn",
      {
        meetingId,
        requiredFields: ["nature"],
        initialFields: { nature: "evaluation" },
      },
      { actor: "cm1" },
    );
    if (!d.ok) throw new Error();
    await host.serverActionRegistry.run(
      "meetings.sendPwn",
      { pwnId: d.value.pwnId },
      { actor: "cm1" },
    );
    const ack = await host.serverActionRegistry.run<AcknowledgePwnOutput>(
      "meetings.acknowledgePwn",
      { pwnId: d.value.pwnId },
      // Iter 11: PARENTS-gated; fam1 acknowledges via PARENTS edge
      // seeded in bootedHost above. The actor string can still
      // differ (audit attribution) — what matters for policy is
      // the principal.
      { actor: "fam1", principal: FAM_PRINCIPAL },
    );
    if (!ack.ok) throw new Error();
    expect(ack.value.status).toBe("acknowledged");
  });

  it("iter 11 — non-family personas are DENIED at acknowledgePwn (PARENTS policy)", async () => {
    const { host } = await bootedHost();
    const meetingId = await createRealMeeting(host);
    const d = await host.serverActionRegistry.run<DraftPwnOutput>(
      "meetings.draftPwn",
      {
        meetingId,
        requiredFields: ["nature"],
        initialFields: { nature: "evaluation" },
      },
      { actor: "cm1" },
    );
    if (!d.ok) throw new Error();
    await host.serverActionRegistry.run(
      "meetings.sendPwn",
      { pwnId: d.value.pwnId },
      { actor: "cm1" },
    );
    // cm1 is the case manager — NOT a family member of s1.
    // Acknowledging on the parent's behalf is denied.
    const denied = await host.serverActionRegistry.run(
      "meetings.acknowledgePwn",
      { pwnId: d.value.pwnId },
      { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
    );
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.error).toMatch(/^policy:/);
  });

  it("draftPwn rejects empty requiredFields", async () => {
    const { host } = await bootedHost();
    const r = await host.serverActionRegistry.run(
      "meetings.draftPwn",
      { meetingId: "m1", requiredFields: [] },
      { actor: "cm1" },
    );
    expect(r.ok).toBe(false);
  });
});

describe("plugin-meetings sub-flow actions — consent", () => {
  it("startConsent (CM) → grantConsent (parent) → revokeConsent (parent) → re-grant cycle", async () => {
    const { host } = await bootedHost();
    const s = await host.serverActionRegistry.run<StartConsentOutput>(
      "meetings.startConsent",
      { studentId: "s1", type: "initial_services" },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    if (!s.ok) throw new Error();
    expect(s.value.status).toBe("pending");
    const consentId = s.value.consentId;

    const grant1 = await host.serverActionRegistry.run(
      "meetings.grantConsent",
      { consentId, note: "agree" },
      { actor: "fam1", principal: FAM_PRINCIPAL },
    );
    expect(grant1.ok).toBe(true);

    const revoke = await host.serverActionRegistry.run(
      "meetings.revokeConsent",
      { consentId, note: "reconsidered" },
      { actor: "fam1", principal: FAM_PRINCIPAL },
    );
    expect(revoke.ok).toBe(true);

    const grant2 = await host.serverActionRegistry.run(
      "meetings.grantConsent",
      { consentId },
      { actor: "fam1", principal: FAM_PRINCIPAL },
    );
    expect(grant2.ok).toBe(true);
  });

  it("denyConsent reaches the denied terminal state", async () => {
    const { host } = await bootedHost();
    const s = await host.serverActionRegistry.run<StartConsentOutput>(
      "meetings.startConsent",
      { studentId: "s1", type: "initial_services" },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    if (!s.ok) throw new Error();
    const r = await host.serverActionRegistry.run(
      "meetings.denyConsent",
      { consentId: s.value.consentId },
      { actor: "fam1", principal: FAM_PRINCIPAL },
    );
    expect(r.ok).toBe(true);
  });

  it("revokeConsent from pending state fails (only granted can be revoked)", async () => {
    const { host } = await bootedHost();
    const s = await host.serverActionRegistry.run<StartConsentOutput>(
      "meetings.startConsent",
      { studentId: "s1", type: "initial_services" },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    if (!s.ok) throw new Error();
    const r = await host.serverActionRegistry.run(
      "meetings.revokeConsent",
      { consentId: s.value.consentId },
      { actor: "fam1", principal: FAM_PRINCIPAL },
    );
    expect(r.ok).toBe(false);
  });

  it("startConsent rejects invalid type", async () => {
    const { host } = await bootedHost();
    const r = await host.serverActionRegistry.run(
      "meetings.startConsent",
      { studentId: "s1", type: "bogus" },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    expect(r.ok).toBe(false);
  });

  it("iter 16 — non-case-manager personas are DENIED at startConsent", async () => {
    const { host } = await bootedHost();
    const denied = await host.serverActionRegistry.run(
      "meetings.startConsent",
      { studentId: "s1", type: "initial_services" },
      { actor: "fam1", principal: FAM_PRINCIPAL },
    );
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.error).toMatch(/^policy:/);
  });

  it("iter 16 — non-parent personas are DENIED at grantConsent", async () => {
    const { host } = await bootedHost();
    const s = await host.serverActionRegistry.run<StartConsentOutput>(
      "meetings.startConsent",
      { studentId: "s1", type: "initial_evaluation" },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    if (!s.ok) throw new Error();
    // Case manager attempting to grant on the parent's behalf — denied.
    const denied = await host.serverActionRegistry.run(
      "meetings.grantConsent",
      { consentId: s.value.consentId },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.error).toMatch(/^policy:/);
  });

  it("listConsents groups by student", async () => {
    const { host } = await bootedHost();
    await host.serverActionRegistry.run(
      "meetings.startConsent",
      { studentId: "s1", type: "initial_evaluation" },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    await host.serverActionRegistry.run(
      "meetings.startConsent",
      { studentId: "s1", type: "initial_services" },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    // s2 has no CASE_MANAGES edge for cm1 → this call denies (policy
    // gate), so the store stays at 0 for s2.
    await host.serverActionRegistry.run(
      "meetings.startConsent",
      { studentId: "s2", type: "initial_services" },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    expect(getMeetingsStore().listConsents("s1")).toHaveLength(2);
    expect(getMeetingsStore().listConsents("s2")).toHaveLength(0);
  });
});

describe("plugin-meetings sub-flow actions — safeguards", () => {
  it("presentSafeguards (CM) → acknowledgeSafeguards (parent) reaches terminal", async () => {
    const { host } = await bootedHost();
    const meetingId = await createRealMeeting(host);
    const p = await host.serverActionRegistry.run<PresentSafeguardsOutput>(
      "meetings.presentSafeguards",
      { meetingId },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    if (!p.ok) throw new Error();
    expect(p.value.status).toBe("presented");
    const a = await host.serverActionRegistry.run<AcknowledgeSafeguardsOutput>(
      "meetings.acknowledgeSafeguards",
      { safeguardId: p.value.safeguardId },
      { actor: "fam1", principal: FAM_PRINCIPAL },
    );
    if (!a.ok) throw new Error();
    expect(a.value.status).toBe("acknowledged");
  });

  it("listSafeguards filters by meeting", async () => {
    const { host } = await bootedHost();
    const m1 = await createRealMeeting(host);
    const m2 = await createRealMeeting(host);
    await host.serverActionRegistry.run(
      "meetings.presentSafeguards",
      { meetingId: m1 },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    await host.serverActionRegistry.run(
      "meetings.presentSafeguards",
      { meetingId: m1 },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    await host.serverActionRegistry.run(
      "meetings.presentSafeguards",
      { meetingId: m2 },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    expect(getMeetingsStore().listSafeguards(m1)).toHaveLength(2);
    expect(getMeetingsStore().listSafeguards(m2)).toHaveLength(1);
  });

  it("acknowledgeSafeguards rejects unknown id", async () => {
    const { host } = await bootedHost();
    const r = await host.serverActionRegistry.run(
      "meetings.acknowledgeSafeguards",
      { safeguardId: "nope" },
      { actor: "fam1", principal: FAM_PRINCIPAL },
    );
    expect(r.ok).toBe(false);
  });

  it("iter 17 — non-CM personas are DENIED at presentSafeguards", async () => {
    const { host } = await bootedHost();
    const meetingId = await createRealMeeting(host);
    const denied = await host.serverActionRegistry.run(
      "meetings.presentSafeguards",
      { meetingId },
      { actor: "fam1", principal: FAM_PRINCIPAL },
    );
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.error).toMatch(/^policy:/);
  });

  it("iter 17 — non-parent personas are DENIED at acknowledgeSafeguards", async () => {
    const { host } = await bootedHost();
    const meetingId = await createRealMeeting(host);
    const p = await host.serverActionRegistry.run<PresentSafeguardsOutput>(
      "meetings.presentSafeguards",
      { meetingId },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    if (!p.ok) throw new Error();
    const denied = await host.serverActionRegistry.run(
      "meetings.acknowledgeSafeguards",
      { safeguardId: p.value.safeguardId },
      { actor: "cm1", principal: CM_PRINCIPAL },
    );
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.error).toMatch(/^policy:/);
  });
});

describe("plugin-meetings sub-flow actions — persistence", () => {
  it("pwn snapshot round-trips: re-hydrating from snapshot store preserves draft → sent transition", async () => {
    const { host } = await bootedHost();
    const d = await host.serverActionRegistry.run<DraftPwnOutput>(
      "meetings.draftPwn",
      {
        meetingId: "m1",
        requiredFields: ["nature"],
        initialFields: { nature: "evaluation" },
      },
      { actor: "cm1" },
    );
    if (!d.ok) throw new Error();
    await host.serverActionRegistry.run(
      "meetings.sendPwn",
      { pwnId: d.value.pwnId },
      { actor: "cm1" },
    );
    // Re-hydrate the actor independently and confirm it's in "sent".
    const store = getMeetingsStore();
    const fresh = await host.stateMachineRegistry.createOrRestore(
      "meetings.pwnFlow",
      d.value.pwnId,
      store.pwnSnapshots,
    );
    expect(fresh.getSnapshot().value).toBe("sent");
  });
});

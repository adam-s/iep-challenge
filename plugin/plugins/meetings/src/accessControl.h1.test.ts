/**
 * Tranche H.1 contract test — proves plugin-contributed access
 * vocabulary works end-to-end against `plugin-meetings`.
 *
 * What this test pins:
 *   - The boot validator accepts plugin-meetings' contributes.accessControl.
 *   - ServerActionRegistry.run evaluates the `meetings.adjournMeeting`
 *     policy BEFORE the handler.
 *   - A non-organizer's adjournMeeting call returns
 *     `{ ok: false, error: "policy: ..." }`; the handler never runs
 *     (the state machine isn't touched, no state transition occurs).
 *   - The denial writes an `access_control.denied` audit row
 *     carrying the correlationId (G.3), the action's qualified
 *     name, the policy id, and the failing principal's id.
 *   - An organizer's adjournMeeting passes the policy (the handler
 *     runs; the state-machine guard takes over from there — the
 *     test doesn't assert success because the meeting isn't in the
 *     reconciled state required by ARDLifecycle's recordingGate).
 */
import { beforeEach, describe, expect, it } from "vitest";
import type { AccessPrincipal } from "@plugin/core";
import { createTestHost } from "@plugin/runtime";
import meetingsPlugin, {
  getMeetingsStore,
  type CreateMeetingOutput,
} from "./index.js";

// Explicit per-call principals — H.1 doesn't wire a request-scoped
// principalResolver yet, so tests pass the principal directly on
// each `run` call. Production hosts will register a resolver that
// reads from request context (AsyncLocalStorage); a later tranche
// adds that seam.
const ORGANIZER: AccessPrincipal = {
  personId: "p-organizer",
  kind: "person",
};
const NON_ORGANIZER: AccessPrincipal = {
  personId: "p-non-organizer",
  kind: "person",
};

beforeEach(() => {
  getMeetingsStore().reset();
});

async function bootedHost() {
  return createTestHost({
    plugins: [meetingsPlugin],
    layers: [["base", {}]],
  });
}

describe("plugin-meetings access control (Tranche H.1)", () => {
  it("non-organizer cannot adjourn a meeting they don't organize", async () => {
    const { host } = await bootedHost();

    // Create a meeting whose organizer is "p-organizer".
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      {
        studentId: "s1",
        organizerPersonId: "p-organizer",
        requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      },
      { actor: "p-organizer", principal: ORGANIZER },
    );
    if (!created.ok) throw new Error(`createMeeting failed: ${created.error}`);
    const meetingId = created.value.meetingId;

    // A different person attempts to adjourn. The policy denies
    // before the handler runs.
    const auditBefore = host.auditor.writer.drain().length;
    const denied = await host.serverActionRegistry.run(
      "meetings.adjournMeeting",
      { meetingId },
      {
        actor: "p-non-organizer",
        principal: NON_ORGANIZER,
        callId: "chain-h1-deny",
      },
    );

    expect(denied.ok).toBe(false);
    if (denied.ok) throw new Error("expected denial");
    expect(denied.error).toMatch(/^policy:/);
    expect(denied.error).toContain("meetings.ORGANIZES");

    // T1: stronger handler-never-ran assertion. The meeting's state
    // is unchanged AND none of meetings.adjourned's audit channel
    // emitted (no begin, no success, no fail) — the handler never
    // got the chance to call ctx.auditor.createEvent.
    expect(getMeetingsStore().getMeeting(meetingId)?.state).toBe("proposed");
    const records = host.auditor.writer.drain().slice(auditBefore);
    const adjournedEvents = records.filter(
      (r) => r.eventId === "meetings.adjourned",
    );
    expect(adjournedEvents).toHaveLength(0);

    // A single access_control.denied audit row landed, carrying the
    // chain's correlationId, the action qualified name, the policy
    // id, and the failing principal. Outcome is "denied" (M2 —
    // distinct from handler-fail).
    const denials = records.filter((r) => r.eventId === "access_control.denied");
    expect(denials).toHaveLength(1);
    const row = denials[0]!;
    expect(row.callId).toBe("chain-h1-deny");
    expect(row.pluginId).toBe("meetings");
    expect(row.outcome).toBe("denied");
    expect(row.meta?.action).toBe("meetings.adjournMeeting");
    expect(row.meta?.correlationId).toBe("chain-h1-deny");
    expect(row.meta?.policyId).toBe("meetings.adjournMeeting");
    expect(row.meta?.principalId).toBe("p-non-organizer");
  });

  it("organizer passes the policy (handler runs; policy posture lands in audit)", async () => {
    const { host } = await bootedHost();
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      {
        studentId: "s2",
        organizerPersonId: "p-organizer",
        requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      },
      { actor: "p-organizer", principal: ORGANIZER },
    );
    if (!created.ok) throw new Error(`createMeeting failed: ${created.error}`);
    const meetingId = created.value.meetingId;

    const auditBefore = host.auditor.writer.drain().length;
    const result = await host.serverActionRegistry.run(
      "meetings.adjournMeeting",
      { meetingId },
      {
        actor: "p-organizer",
        principal: ORGANIZER,
        callId: "chain-h1-allow",
      },
    );

    // The state machine will reject the transition (meeting is in
    // "proposed", not "reconciled") — that's fine; the policy check
    // passed and the handler ran.
    if (!result.ok) {
      expect(result.error).not.toMatch(/^policy:/);
    }

    const records = host.auditor.writer.drain().slice(auditBefore);
    const denials = records.filter((r) => r.eventId === "access_control.denied");
    expect(denials).toHaveLength(0);

    // T2: positive assertion — handler actually ran. The auditor's
    // begin record for meetings.adjourned lands as soon as the
    // handler enters; if the policy stage had erroneously denied
    // AND no row was written, this would fail.
    const adjournedBegin = records.find(
      (r) => r.eventId === "meetings.adjourned" && r.outcome === "begin",
    );
    expect(adjournedBegin).toBeDefined();
    // Policy posture is captured: named policy id on the success/
    // fail row's meta (or on the begin row, since the auditor
    // wrapper folds the meta in at createEvent time).
    expect(adjournedBegin?.meta?.policyMode).toBe("named");
    expect(adjournedBegin?.meta?.policyId).toBe("meetings.adjournMeeting");
    expect(adjournedBegin?.meta?.correlationId).toBe("chain-h1-allow");
  });

  it("open-policy actions allow + carry open-policy attestation in audit", async () => {
    const { host } = await bootedHost();
    const auditBefore = host.auditor.writer.drain().length;
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      {
        studentId: "s3",
        organizerPersonId: "p-organizer",
        requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      },
      { actor: "p-some-actor", principal: ORGANIZER },
    );
    expect(created.ok).toBe(true);

    const records = host.auditor.writer.drain().slice(auditBefore);
    const denials = records.filter((r) => r.eventId === "access_control.denied");
    expect(denials).toHaveLength(0);

    // H2: open-policy actions record policyMode + policyReason on
    // their audit rows so "which open-policy actions ran today?"
    // becomes a queryable trace.
    const createdBegin = records.find(
      (r) => r.eventId === "meetings.created" && r.outcome === "begin",
    );
    expect(createdBegin?.meta?.policyMode).toBe("open");
    expect(createdBegin?.meta?.policyReason).toMatch(/H\.1 in-flight/);
  });
});

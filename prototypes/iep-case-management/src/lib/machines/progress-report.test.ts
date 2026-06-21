import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import {
  progressReportMachine,
  replayProgressReport,
  type AuditReplayEvent,
} from "./progress-report";

describe("progressReportMachine — invariants", () => {
  it("starts in 'absent' until a draft is created", () => {
    const a = createActor(progressReportMachine, {
      input: { iepVersionId: "iv-1", changeRequests: [] },
    });
    a.start();
    expect(a.getSnapshot().value).toBe("absent");
  });

  it("absent → draft on create_draft", () => {
    const a = createActor(progressReportMachine, {
      input: { iepVersionId: "iv-1", changeRequests: [] },
    });
    a.start();
    a.send({
      type: "create_draft",
      actorPersonId: "p-cm",
      draftEventId: "de-1",
    });
    const snap = a.getSnapshot();
    expect(snap.value).toBe("draft");
    expect(snap.context.draftEventId).toBe("de-1");
    expect(snap.context.createdBy).toBe("p-cm");
  });

  it("draft → in_review → approved is the legal happy path", () => {
    const a = createActor(progressReportMachine, {
      input: { iepVersionId: "iv-1", changeRequests: [] },
    });
    a.start();
    a.send({
      type: "create_draft",
      actorPersonId: "p-cm",
      draftEventId: "de-1",
    });
    a.send({ type: "submit_for_review", actorPersonId: "p-cm" });
    expect(a.getSnapshot().value).toBe("in_review");
    a.send({ type: "approve", actorPersonId: "p-admin" });
    expect(a.getSnapshot().value).toBe("approved");
    expect(a.getSnapshot().context.approvedBy).toBe("p-admin");
  });

  it("approved is terminal — further events are ignored", () => {
    const a = createActor(progressReportMachine, {
      input: { iepVersionId: "iv-1", changeRequests: [] },
    });
    a.start();
    a.send({
      type: "create_draft",
      actorPersonId: "p-cm",
      draftEventId: "de-1",
    });
    a.send({ type: "submit_for_review", actorPersonId: "p-cm" });
    a.send({ type: "approve", actorPersonId: "p-admin" });
    a.send({
      type: "create_draft",
      actorPersonId: "p-cm",
      draftEventId: "de-2",
    });
    expect(a.getSnapshot().value).toBe("approved"); // stayed terminal
  });

  it("request_changes from in_review returns to draft and records the reason", () => {
    const a = createActor(progressReportMachine, {
      input: { iepVersionId: "iv-1", changeRequests: [] },
    });
    a.start();
    a.send({
      type: "create_draft",
      actorPersonId: "p-cm",
      draftEventId: "de-1",
    });
    a.send({ type: "submit_for_review", actorPersonId: "p-cm" });
    a.send({
      type: "request_changes",
      actorPersonId: "p-admin",
      reason: "Goal 2 narrative is too vague.",
      at: "2026-05-08T10:00:00Z",
    });
    const snap = a.getSnapshot();
    expect(snap.value).toBe("draft");
    expect(snap.context.changeRequests.length).toBe(1);
    expect(snap.context.changeRequests[0].reason).toContain("Goal 2");
  });

  it("cannot reach approved without going through in_review", () => {
    const a = createActor(progressReportMachine, {
      input: { iepVersionId: "iv-1", changeRequests: [] },
    });
    a.start();
    a.send({
      type: "create_draft",
      actorPersonId: "p-cm",
      draftEventId: "de-1",
    });
    // Try to approve directly from draft — illegal transition.
    a.send({ type: "approve", actorPersonId: "p-admin" });
    expect(a.getSnapshot().value).toBe("draft"); // not approved
  });

  it("cannot submit_for_review from absent", () => {
    const a = createActor(progressReportMachine, {
      input: { iepVersionId: "iv-1", changeRequests: [] },
    });
    a.start();
    a.send({ type: "submit_for_review", actorPersonId: "p-cm" });
    expect(a.getSnapshot().value).toBe("absent");
  });
});

describe("replayProgressReport — audit log → state", () => {
  const events: AuditReplayEvent[] = [
    {
      action: "progress_report.draft.created",
      actorPersonId: "p-cm",
      at: "2026-05-01T10:00:00Z",
      metadata: { draftEventId: "de-1" },
    },
    {
      action: "progress_report.submitted_for_review",
      actorPersonId: "p-cm",
      at: "2026-05-02T09:00:00Z",
    },
    {
      action: "progress_report.changes_requested",
      actorPersonId: "p-admin",
      at: "2026-05-03T11:00:00Z",
      metadata: { reason: "Need more detail." },
    },
    {
      action: "progress_report.submitted_for_review",
      actorPersonId: "p-cm",
      at: "2026-05-04T10:00:00Z",
    },
    {
      action: "progress_report.approved",
      actorPersonId: "p-admin",
      at: "2026-05-05T09:00:00Z",
    },
  ];

  it("derives terminal 'approved' state from a happy-path audit sequence", () => {
    const result = replayProgressReport({ iepVersionId: "iv-1", events });
    expect(result.state).toBe("approved");
    expect(result.context.changeRequests).toHaveLength(1);
    expect(result.context.approvedBy).toBe("p-admin");
    expect(result.ignored).toHaveLength(0);
  });

  it("flags out-of-order events as ignored without corrupting state", () => {
    const result = replayProgressReport({
      iepVersionId: "iv-1",
      events: [
        {
          action: "progress_report.approved", // illegal: nothing in absent
          actorPersonId: "p-cm",
          at: "2026-05-01T00:00:00Z",
        },
        {
          action: "progress_report.draft.created",
          actorPersonId: "p-cm",
          at: "2026-05-02T00:00:00Z",
          metadata: { draftEventId: "de-1" },
        },
      ],
    });
    expect(result.state).toBe("draft");
    expect(result.ignored).toHaveLength(1);
    expect(result.ignored[0].action).toBe("progress_report.approved");
  });

  it("returns 'absent' for an empty event list", () => {
    const result = replayProgressReport({ iepVersionId: "iv-1", events: [] });
    expect(result.state).toBe("absent");
  });
});

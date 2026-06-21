import { describe, expect, it } from "vitest";
import {
  currentContext,
  currentStateLabel,
  initialArdSnapshot,
  nextArdSnapshot,
} from "./transition";

function startProposed() {
  return initialArdSnapshot({ meetingId: "m-1", subtype: "annual" });
}

describe("initialArdSnapshot", () => {
  it("produces a fresh snapshot in `proposed`", () => {
    const snap = startProposed();
    expect(currentStateLabel(snap)).toBe("proposed");
    expect(currentContext(snap).meetingId).toBe("m-1");
    expect(currentContext(snap).subtype).toBe("annual");
  });
});

describe("nextArdSnapshot — happy paths", () => {
  it("send_notice advances proposed → notice_pending and persists noticeSentAt", () => {
    const a = startProposed();
    const b = nextArdSnapshot(a, {
      type: "send_notice",
      sentAt: "2026-05-13T10:00:00Z",
      actorPersonId: "p1",
    });
    expect(currentStateLabel(b)).toBe("notice_pending");
    expect(currentContext(b).noticeSentAt).toBe("2026-05-13T10:00:00Z");
  });

  it("snapshots are independent — the prior snapshot is untouched", () => {
    const a = startProposed();
    const b = nextArdSnapshot(a, {
      type: "send_notice",
      sentAt: "t1",
      actorPersonId: "p1",
    });
    expect(currentStateLabel(a)).toBe("proposed");
    expect(currentStateLabel(b)).toBe("notice_pending");
  });
});

describe("nextArdSnapshot — rejection", () => {
  it("throws when the machine has no handler for the event in the current state", () => {
    const a = startProposed();
    expect(() =>
      nextArdSnapshot(a, {
        type: "sign_agreement",
        at: "t1",
        actorPersonId: "p1",
      }),
    ).toThrow(/rejected event "sign_agreement"/);
  });

  it("throws when a guard rejects an event (quorum missing on convene_meeting)", () => {
    const a = nextArdSnapshot(startProposed(), {
      type: "send_notice",
      sentAt: "t1",
      actorPersonId: "p1",
    });
    expect(() =>
      nextArdSnapshot(a, {
        type: "convene_meeting",
        conveneAt: "t2",
        actorPersonId: "p1",
      }),
    ).toThrow(/rejected event "convene_meeting"/);
  });
});

describe("nextArdSnapshot — context-only mutations (self-loops)", () => {
  it("record_attendance in notice_pending fires (context changes even though state does not)", () => {
    const a = nextArdSnapshot(startProposed(), {
      type: "send_notice",
      sentAt: "t1",
      actorPersonId: "p1",
    });
    const b = nextArdSnapshot(a, {
      type: "record_attendance",
      actorPersonId: "p1",
      participantUpdate: {
        personId: "lea-1",
        requiredRole: "lea_representative",
        attendedAt: "t2",
      },
    });
    expect(currentStateLabel(b)).toBe("notice_pending");
    expect(currentContext(b).participants).toHaveLength(1);
    expect(currentContext(b).participants[0].personId).toBe("lea-1");
  });
});

import { describe, expect, it } from "vitest";
import {
  computeReceivingArdDeadline,
  nextTransferState,
  suggestedNextEvent,
  type TransferSnapshot,
} from "./transfer";
import { defaultCalendarRegistry } from "@/lib/deadlines/default-registry";

const REGISTRY = defaultCalendarRegistry();
const NOW = new Date("2026-05-12T12:00:00Z");
const ACTOR = "00000000-0000-0000-0000-000000000001";

function initiateOut(): TransferSnapshot {
  const r = nextTransferState(
    null,
    { kind: "initiate", direction: "out", partnerLea: "Westlake ISD", actorPersonId: ACTOR },
    NOW,
    REGISTRY,
  );
  if (!r.ok) throw new Error(r.reason);
  return r.next;
}

function intakeIn(): TransferSnapshot {
  const r = nextTransferState(
    null,
    { kind: "intake", direction: "in", partnerLea: "Highland Park ISD", actorPersonId: ACTOR },
    NOW,
    REGISTRY,
  );
  if (!r.ok) throw new Error(r.reason);
  return r.next;
}

describe("nextTransferState — outgoing", () => {
  it("initiate seeds records_requested with a 10-school-day deadline", () => {
    const s = initiateOut();
    expect(s.direction).toBe("out");
    expect(s.status).toBe("records_requested");
    expect(s.partnerLea).toBe("Westlake ISD");
    expect(s.recordsTransmittalDeadlineAt).toBeDefined();
    expect(new Date(s.recordsTransmittalDeadlineAt!).getTime()).toBeGreaterThan(
      NOW.getTime(),
    );
  });

  it("mark_records_sent moves records_requested → records_received", () => {
    const s1 = initiateOut();
    const r = nextTransferState(s1, { kind: "mark_records_sent" }, NOW, REGISTRY);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.next.status).toBe("records_received");
      expect(r.next.recordsTransmittedAt).toBeDefined();
    }
  });

  it("close moves any in-flight state → closed", () => {
    const s1 = initiateOut();
    const r = nextTransferState(s1, { kind: "close" }, NOW, REGISTRY);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.next.status).toBe("closed");
      expect(r.next.closedAt).toBeDefined();
    }
  });

  it("incoming-only events refuse on outgoing snapshots", () => {
    const s1 = initiateOut();
    const r = nextTransferState(
      s1,
      { kind: "mark_records_received" },
      NOW,
      REGISTRY,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/outgoing/i);
  });
});

describe("nextTransferState — incoming", () => {
  it("intake seeds records_requested without a transmittal deadline", () => {
    const s = intakeIn();
    expect(s.direction).toBe("in");
    expect(s.status).toBe("records_requested");
    expect(s.recordsTransmittalDeadlineAt).toBeUndefined();
  });

  it("walks the full incoming lifecycle", () => {
    let s = intakeIn();
    let r = nextTransferState(
      s,
      { kind: "mark_records_received" },
      NOW,
      REGISTRY,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    s = r.next;
    expect(s.status).toBe("records_received");

    r = nextTransferState(
      s,
      { kind: "mark_comparable_services_started" },
      NOW,
      REGISTRY,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    s = r.next;
    expect(s.status).toBe("comparable_services_in_effect");
    expect(s.comparableServicesStartedAt).toBeDefined();
    expect(s.receivingArdDeadlineAt).toBeDefined();

    r = nextTransferState(s, { kind: "mark_receiving_ard_held" }, NOW, REGISTRY);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    s = r.next;
    expect(s.status).toBe("receiving_ard_held");

    r = nextTransferState(s, { kind: "close" }, NOW, REGISTRY);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.next.status).toBe("closed");
  });

  it("skipping steps fails with a clear reason", () => {
    const s1 = intakeIn();
    const r = nextTransferState(
      s1,
      { kind: "mark_comparable_services_started" },
      NOW,
      REGISTRY,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/records_received/);
  });

  it("outgoing-only event refuses on incoming snapshot", () => {
    const s1 = intakeIn();
    const r = nextTransferState(s1, { kind: "mark_records_sent" }, NOW, REGISTRY);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/incoming/i);
  });
});

describe("nextTransferState — null snapshot", () => {
  it("rejects events other than initiate/intake when no transfer is in flight", () => {
    const r = nextTransferState(null, { kind: "close" }, NOW, REGISTRY);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/no transfer in flight/i);
  });
});

describe("nextTransferState — closed snapshot", () => {
  it("rejects every event once closed", () => {
    const s1 = initiateOut();
    const closed = nextTransferState(s1, { kind: "close" }, NOW, REGISTRY);
    if (!closed.ok) throw new Error(closed.reason);
    const r = nextTransferState(
      closed.next,
      { kind: "mark_records_sent" },
      NOW,
      REGISTRY,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/closed/i);
  });

  it("rejects re-initiation while one is in flight", () => {
    const s1 = initiateOut();
    const r = nextTransferState(
      s1,
      { kind: "initiate", direction: "out", partnerLea: "Other ISD", actorPersonId: ACTOR },
      NOW,
      REGISTRY,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/in flight/i);
  });
});

describe("computeReceivingArdDeadline", () => {
  it("adds 30 calendar days", () => {
    const out = computeReceivingArdDeadline(NOW);
    expect(out.getUTCDate()).toBe(11); // 2026-05-12 + 30 days = 2026-06-11
    expect(out.getUTCMonth()).toBe(5); // June
  });
});

describe("suggestedNextEvent", () => {
  it("outgoing path", () => {
    const s1 = initiateOut();
    expect(suggestedNextEvent(s1)).toBe("mark_records_sent");
    const r = nextTransferState(s1, { kind: "mark_records_sent" }, NOW, REGISTRY);
    if (!r.ok) throw new Error(r.reason);
    expect(suggestedNextEvent(r.next)).toBe("close");
  });

  it("incoming path", () => {
    let s = intakeIn();
    expect(suggestedNextEvent(s)).toBe("mark_records_received");
    let r = nextTransferState(s, { kind: "mark_records_received" }, NOW, REGISTRY);
    if (!r.ok) throw new Error(r.reason);
    s = r.next;
    expect(suggestedNextEvent(s)).toBe("mark_comparable_services_started");
    r = nextTransferState(s, { kind: "mark_comparable_services_started" }, NOW, REGISTRY);
    if (!r.ok) throw new Error(r.reason);
    s = r.next;
    expect(suggestedNextEvent(s)).toBe("mark_receiving_ard_held");
    r = nextTransferState(s, { kind: "mark_receiving_ard_held" }, NOW, REGISTRY);
    if (!r.ok) throw new Error(r.reason);
    s = r.next;
    expect(suggestedNextEvent(s)).toBe("close");
  });

  it("returns null when closed", () => {
    const s1 = initiateOut();
    const r = nextTransferState(s1, { kind: "close" }, NOW, REGISTRY);
    if (!r.ok) throw new Error(r.reason);
    expect(suggestedNextEvent(r.next)).toBeNull();
  });
});

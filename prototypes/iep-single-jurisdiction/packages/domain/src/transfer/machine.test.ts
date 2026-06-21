import { describe, expect, it } from "vitest";
import { defaultCalendarRegistry } from "../deadlines/default-registry";
import {
  nextTransferState,
  prettyTransferStatus,
  suggestedNextEvent,
  type TransferSnapshot,
} from "./machine";

const registry = defaultCalendarRegistry();
const NOW = new Date("2026-04-13T00:00:00Z");

describe("nextTransferState — outgoing", () => {
  it("initiate stamps a +10 school-day records deadline", () => {
    const result = nextTransferState(
      null,
      {
        kind: "initiate",
        direction: "out",
        partnerLea: "Westlake ISD",
        actorPersonId: "actor-1",
      },
      NOW,
      registry,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.snapshot.direction).toBe("out");
    expect(result.snapshot.status).toBe("records_requested");
    expect(result.snapshot.partnerLea).toBe("Westlake ISD");
    expect(result.snapshot.recordsTransmittalDeadlineAt).toBeInstanceOf(Date);
  });

  it("outgoing path: records_requested → records_received → closed", () => {
    const initiated = nextTransferState(
      null,
      {
        kind: "initiate",
        direction: "out",
        partnerLea: "Westlake ISD",
        actorPersonId: "actor-1",
      },
      NOW,
      registry,
    );
    if (!initiated.ok) throw new Error("initiate failed");
    const sent = nextTransferState(
      initiated.snapshot,
      { kind: "mark_records_sent" },
      NOW,
      registry,
    );
    if (!sent.ok) throw new Error("mark_records_sent failed");
    expect(sent.snapshot.status).toBe("records_received");
    expect(sent.snapshot.recordsTransmittedAt).toBeInstanceOf(Date);

    const closed = nextTransferState(
      sent.snapshot,
      { kind: "close" },
      NOW,
      registry,
    );
    if (!closed.ok) throw new Error("close failed");
    expect(closed.snapshot.status).toBe("closed");
  });

  it("rejects incoming-only events on outgoing transfers", () => {
    const initiated = nextTransferState(
      null,
      {
        kind: "initiate",
        direction: "out",
        partnerLea: "Westlake ISD",
        actorPersonId: "actor-1",
      },
      NOW,
      registry,
    );
    if (!initiated.ok) throw new Error("initiate failed");
    const bad = nextTransferState(
      initiated.snapshot,
      { kind: "mark_comparable_services_started" },
      NOW,
      registry,
    );
    expect(bad.ok).toBe(false);
  });
});

describe("nextTransferState — incoming", () => {
  it("intake stamps no records-deadline (the 10-day clock is outgoing-only)", () => {
    const result = nextTransferState(
      null,
      {
        kind: "intake",
        direction: "in",
        partnerLea: "Highland Park ISD",
        actorPersonId: "actor-1",
      },
      NOW,
      registry,
    );
    if (!result.ok) throw new Error("intake failed");
    expect(result.snapshot.direction).toBe("in");
    expect(result.snapshot.status).toBe("records_requested");
    expect(result.snapshot.recordsTransmittalDeadlineAt).toBeUndefined();
  });

  it("incoming path: records_requested → records_received → comparable_services_in_effect → receiving_ard_held → closed", () => {
    let s: TransferSnapshot | null = null;
    for (const ev of [
      {
        kind: "intake" as const,
        direction: "in" as const,
        partnerLea: "Highland Park ISD",
        actorPersonId: "actor-1",
      },
      { kind: "mark_records_received" as const },
      { kind: "mark_comparable_services_started" as const },
      { kind: "mark_receiving_ard_held" as const },
      { kind: "close" as const },
    ]) {
      const r = nextTransferState(s, ev, NOW, registry);
      if (!r.ok) throw new Error(`event ${ev.kind} failed: ${r.reason}`);
      s = r.snapshot;
    }
    expect(s!.status).toBe("closed");
  });

  it("comparable-services start stamps a +30 calendar-day receiving-ARD deadline", () => {
    let s: TransferSnapshot | null = null;
    for (const ev of [
      {
        kind: "intake" as const,
        direction: "in" as const,
        partnerLea: "Highland Park ISD",
        actorPersonId: "actor-1",
      },
      { kind: "mark_records_received" as const },
      { kind: "mark_comparable_services_started" as const },
    ]) {
      const r = nextTransferState(s, ev, NOW, registry);
      if (!r.ok) throw new Error(`event ${ev.kind} failed: ${r.reason}`);
      s = r.snapshot;
    }
    expect(s!.receivingArdDeadlineAt).toBeInstanceOf(Date);
    const deadline = s!.receivingArdDeadlineAt as Date;
    // 30 calendar days from 2026-04-13 → 2026-05-13.
    expect(deadline.toISOString().slice(0, 10)).toBe("2026-05-13");
  });
});

describe("guard rails", () => {
  it("refuses initiate when a transfer is already in flight", () => {
    const initiated = nextTransferState(
      null,
      {
        kind: "intake",
        direction: "in",
        partnerLea: "Highland Park ISD",
        actorPersonId: "actor-1",
      },
      NOW,
      registry,
    );
    if (!initiated.ok) throw new Error("intake failed");
    const dup = nextTransferState(
      initiated.snapshot,
      {
        kind: "initiate",
        direction: "out",
        partnerLea: "Other ISD",
        actorPersonId: "actor-2",
      },
      NOW,
      registry,
    );
    expect(dup.ok).toBe(false);
  });

  it("refuses any event after close", () => {
    let s: TransferSnapshot | null = null;
    for (const ev of [
      {
        kind: "initiate" as const,
        direction: "out" as const,
        partnerLea: "Westlake ISD",
        actorPersonId: "actor-1",
      },
      { kind: "mark_records_sent" as const },
      { kind: "close" as const },
    ]) {
      const r = nextTransferState(s, ev, NOW, registry);
      if (!r.ok) throw new Error(`event ${ev.kind} failed: ${r.reason}`);
      s = r.snapshot;
    }
    const bad = nextTransferState(s, { kind: "close" }, NOW, registry);
    expect(bad.ok).toBe(false);
  });
});

describe("suggestedNextEvent", () => {
  it("walks the outgoing path", () => {
    const r1 = nextTransferState(
      null,
      {
        kind: "initiate",
        direction: "out",
        partnerLea: "Westlake ISD",
        actorPersonId: "actor-1",
      },
      NOW,
      registry,
    );
    if (!r1.ok) throw new Error("initiate failed");
    expect(suggestedNextEvent(r1.snapshot)).toBe("mark_records_sent");
    const r2 = nextTransferState(
      r1.snapshot,
      { kind: "mark_records_sent" },
      NOW,
      registry,
    );
    if (!r2.ok) throw new Error("mark_records_sent failed");
    expect(suggestedNextEvent(r2.snapshot)).toBe("close");
  });

  it("returns null when closed", () => {
    const r1 = nextTransferState(
      null,
      {
        kind: "initiate",
        direction: "out",
        partnerLea: "Westlake ISD",
        actorPersonId: "actor-1",
      },
      NOW,
      registry,
    );
    if (!r1.ok) throw new Error("initiate failed");
    const r2 = nextTransferState(r1.snapshot, { kind: "close" }, NOW, registry);
    if (!r2.ok) throw new Error("close failed");
    expect(suggestedNextEvent(r2.snapshot)).toBeNull();
  });
});

describe("prettyTransferStatus", () => {
  it("renders human-readable labels", () => {
    expect(prettyTransferStatus("records_requested")).toBe("Records requested");
    expect(prettyTransferStatus("closed")).toBe("Closed");
  });
});

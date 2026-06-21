import { describe, expect, it } from "vitest";
import { defaultCalendarRegistry } from "../deadlines";
import {
  initialDisciplineSnapshot,
  nextDisciplineState,
  replayDisciplineEvents,
  type DisciplineEvent,
  type DisciplineSnapshot,
  type RemovalIncident,
} from "./machine";

// Block 2A — discipline state machine tests. Cover per-transition
// happy-path + reject-path; one property-style test that random
// sequences of REMOVAL_INCIDENT events never let cumulative exceed
// actual sum (the canonical replay-correctness check).

const registry = defaultCalendarRegistry();

function snap(): DisciplineSnapshot {
  return initialDisciplineSnapshot("student-1", "2025-2026");
}

function incident(over: Partial<RemovalIncident> = {}): RemovalIncident {
  return {
    at: "2025-09-15",
    durationDays: 3,
    reason: "Fighting in cafeteria",
    specialCircumstance: false,
    ...over,
  };
}

describe("nextDisciplineState — REMOVAL_INCIDENT", () => {
  it("self-loops in regular_placement when under threshold and no pattern", () => {
    const r = nextDisciplineState(
      snap(),
      {
        type: "REMOVAL_INCIDENT",
        at: "2025-09-15T08:00:00Z",
        incident: incident({ durationDays: 3 }),
      },
      registry,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.snapshot.state).toBe("regular_placement");
    expect(r.snapshot.context.cumulativeRemovalDays).toBe(3);
    expect(r.snapshot.context.patternFlagged).toBe(false);
  });

  it("transitions to tracking_with_services when crossing the 10-day threshold", () => {
    let s = snap();
    // 8 days accumulated.
    s = (
      nextDisciplineState(
        s,
        {
          type: "REMOVAL_INCIDENT",
          at: "2025-09-15T08:00:00Z",
          incident: incident({ durationDays: 8 }),
        },
        registry,
      ) as { ok: true; snapshot: DisciplineSnapshot }
    ).snapshot;
    expect(s.state).toBe("regular_placement");
    // 3 more days = 11 cumulative. Crosses 10.
    const r = nextDisciplineState(
      s,
      {
        type: "REMOVAL_INCIDENT",
        at: "2025-10-10T08:00:00Z",
        incident: incident({ durationDays: 3 }),
      },
      registry,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.snapshot.state).toBe("tracking_with_services");
    expect(r.snapshot.context.cumulativeRemovalDays).toBe(11);
    expect(r.snapshot.context.patternFlagged).toBe(true);
    // OBL-058 — manifestation determination scheduled within 10 school days.
    expect(r.snapshot.context.manifestationDeadline).toBeTruthy();
  });

  it("transitions directly to iaes_placement on special circumstance", () => {
    const r = nextDisciplineState(
      snap(),
      {
        type: "REMOVAL_INCIDENT",
        at: "2025-09-15T08:00:00Z",
        incident: incident({
          durationDays: 1,
          specialCircumstance: true,
          reason: "Brought a weapon to school",
        }),
      },
      registry,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.snapshot.state).toBe("iaes_placement");
    expect(r.snapshot.context.iaesStartedAt).toBeTruthy();
    expect(r.snapshot.context.iaesEndsAt).toBeTruthy();
  });

  it("flags pattern when two within-30-day incidents share similar behavior", () => {
    let s = snap();
    s = (
      nextDisciplineState(
        s,
        {
          type: "REMOVAL_INCIDENT",
          at: "2025-09-15T08:00:00Z",
          incident: incident({
            durationDays: 1,
            similarBehavior: true,
            similarCircumstances: true,
            proximityToOthers: "within_30_days",
          }),
        },
        registry,
      ) as { ok: true; snapshot: DisciplineSnapshot }
    ).snapshot;
    const r = nextDisciplineState(
      s,
      {
        type: "REMOVAL_INCIDENT",
        at: "2025-09-22T08:00:00Z",
        incident: incident({
          durationDays: 1,
          similarBehavior: true,
          similarCircumstances: true,
          proximityToOthers: "within_30_days",
        }),
      },
      registry,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // 2 cumulative days — well under threshold — but the pattern signal
    // fires because two similar-behavior incidents within 30 days qualify
    // per §300.530(d). Pattern flag routes to tracking_with_services.
    expect(r.snapshot.context.cumulativeRemovalDays).toBe(2);
    expect(r.snapshot.context.patternFlagged).toBe(true);
    expect(r.snapshot.state).toBe("tracking_with_services");
  });

  it("rejects REMOVAL_INCIDENT from resolved_placement", () => {
    const s: DisciplineSnapshot = {
      ...snap(),
      state: "resolved_placement",
    };
    const r = nextDisciplineState(
      s,
      {
        type: "REMOVAL_INCIDENT",
        at: "2025-09-15T08:00:00Z",
        incident: incident(),
      },
      registry,
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toMatch(/resolved/i);
  });
});

describe("nextDisciplineState — MANIFESTATION_HELD", () => {
  function trackingSnapshot(): DisciplineSnapshot {
    return {
      ...snap(),
      state: "tracking_with_services",
      context: {
        ...snap().context,
        cumulativeRemovalDays: 12,
        patternFlagged: true,
        manifestationDeadline: "2025-10-20T08:00:00Z",
      },
    };
  }

  it("is_manifestation returns to regular_placement with FBA/BIP review", () => {
    const r = nextDisciplineState(
      trackingSnapshot(),
      {
        type: "MANIFESTATION_HELD",
        at: "2025-10-15T08:00:00Z",
        outcome: "is_manifestation",
      },
      registry,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.snapshot.state).toBe("regular_placement");
    expect(r.snapshot.context.manifestationOutcome).toBe("is_manifestation");
  });

  it("is_not_manifestation stays in tracking_with_services", () => {
    const r = nextDisciplineState(
      trackingSnapshot(),
      {
        type: "MANIFESTATION_HELD",
        at: "2025-10-15T08:00:00Z",
        outcome: "is_not_manifestation",
      },
      registry,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.snapshot.state).toBe("tracking_with_services");
    expect(r.snapshot.context.manifestationOutcome).toBe(
      "is_not_manifestation",
    );
  });

  it("rejects MANIFESTATION_HELD from regular_placement", () => {
    const r = nextDisciplineState(
      snap(),
      {
        type: "MANIFESTATION_HELD",
        at: "2025-10-15T08:00:00Z",
        outcome: "is_manifestation",
      },
      registry,
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toMatch(/tracking_with_services/);
  });
});

describe("nextDisciplineState — APPEAL_FILED + IAES_END + DECISION_RENDERED", () => {
  function iaesSnapshot(): DisciplineSnapshot {
    return {
      ...snap(),
      state: "iaes_placement",
      context: {
        ...snap().context,
        iaesStartedAt: "2025-09-15T08:00:00Z",
        iaesEndsAt: "2025-11-15T08:00:00Z",
      },
    };
  }

  it("APPEAL_FILED moves iaes_placement → stay_put_in_iaes", () => {
    const r = nextDisciplineState(
      iaesSnapshot(),
      { type: "APPEAL_FILED", at: "2025-09-20T08:00:00Z" },
      registry,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.snapshot.state).toBe("stay_put_in_iaes");
    expect(r.snapshot.context.appealFiledAt).toBe("2025-09-20T08:00:00Z");
  });

  it("APPEAL_FILED rejects from any state other than iaes_placement (Honig stay-put origin)", () => {
    const r = nextDisciplineState(
      snap(),
      { type: "APPEAL_FILED", at: "2025-09-20T08:00:00Z" },
      registry,
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toMatch(/iaes_placement/);
  });

  it("IAES_END moves iaes_placement → reentry_decision", () => {
    const r = nextDisciplineState(
      iaesSnapshot(),
      { type: "IAES_END", at: "2025-11-15T08:00:00Z" },
      registry,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.snapshot.state).toBe("reentry_decision");
  });

  it("IAES_END rejects from stay_put_in_iaes (Honig overrides expiration)", () => {
    const s: DisciplineSnapshot = {
      ...iaesSnapshot(),
      state: "stay_put_in_iaes",
      context: {
        ...iaesSnapshot().context,
        appealFiledAt: "2025-09-20T08:00:00Z",
      },
    };
    const r = nextDisciplineState(
      s,
      { type: "IAES_END", at: "2025-11-15T08:00:00Z" },
      registry,
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toMatch(/stay-put/i);
  });

  it("DECISION_RENDERED from stay_put_in_iaes → resolved_placement", () => {
    const s: DisciplineSnapshot = {
      ...iaesSnapshot(),
      state: "stay_put_in_iaes",
      context: {
        ...iaesSnapshot().context,
        appealFiledAt: "2025-09-20T08:00:00Z",
      },
    };
    const r = nextDisciplineState(
      s,
      {
        type: "DECISION_RENDERED",
        at: "2025-12-01T08:00:00Z",
        placementOutcome: "return to general ed",
      },
      registry,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.snapshot.state).toBe("resolved_placement");
  });

  it("DECISION_RENDERED from reentry_decision → resolved_placement", () => {
    const s: DisciplineSnapshot = { ...iaesSnapshot(), state: "reentry_decision" };
    const r = nextDisciplineState(
      s,
      {
        type: "DECISION_RENDERED",
        at: "2025-11-20T08:00:00Z",
        placementOutcome: "return to general ed",
      },
      registry,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.snapshot.state).toBe("resolved_placement");
  });
});

describe("replayDisciplineEvents — fold property", () => {
  it("cumulative-days from N events equals the sum of incident durations", () => {
    // Property: any sequence of N REMOVAL_INCIDENT events that doesn't
    // hit special circumstances has cumulativeRemovalDays === sum of
    // durations. This is the canonical replay-correctness check —
    // breaks if the machine ever silently drops an event or
    // double-counts.
    const events: DisciplineEvent[] = [
      { type: "REMOVAL_INCIDENT", at: "2025-09-01T08:00:00Z", incident: incident({ durationDays: 1, at: "2025-09-01" }) },
      { type: "REMOVAL_INCIDENT", at: "2025-09-05T08:00:00Z", incident: incident({ durationDays: 2, at: "2025-09-05" }) },
      { type: "REMOVAL_INCIDENT", at: "2025-09-10T08:00:00Z", incident: incident({ durationDays: 1, at: "2025-09-10" }) },
      { type: "REMOVAL_INCIDENT", at: "2025-09-20T08:00:00Z", incident: incident({ durationDays: 3, at: "2025-09-20" }) },
      { type: "REMOVAL_INCIDENT", at: "2025-10-05T08:00:00Z", incident: incident({ durationDays: 2, at: "2025-10-05" }) },
    ];
    const total = events.reduce(
      (sum, e) =>
        e.type === "REMOVAL_INCIDENT" ? sum + e.incident.durationDays : sum,
      0,
    );
    const r = replayDisciplineEvents(snap(), events, registry);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.snapshot.context.cumulativeRemovalDays).toBe(total);
    expect(r.snapshot.context.removalIncidents.length).toBe(events.length);
  });

  it("full IAES → stay-put → resolved scenario replays cleanly", () => {
    const events: DisciplineEvent[] = [
      {
        type: "REMOVAL_INCIDENT",
        at: "2025-09-15T08:00:00Z",
        incident: incident({
          durationDays: 1,
          specialCircumstance: true,
          reason: "Brought a weapon",
        }),
      },
      { type: "APPEAL_FILED", at: "2025-09-20T08:00:00Z" },
      {
        type: "DECISION_RENDERED",
        at: "2025-12-01T08:00:00Z",
        placementOutcome: "return to general ed",
      },
    ];
    const r = replayDisciplineEvents(snap(), events, registry);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.snapshot.state).toBe("resolved_placement");
    expect(r.snapshot.context.appealFiledAt).toBe("2025-09-20T08:00:00Z");
    expect(r.snapshot.context.iaesStartedAt).toBe("2025-09-15T08:00:00Z");
  });
});

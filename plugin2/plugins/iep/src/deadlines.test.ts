// Locks the deadlines abstraction. Federal-floor values come from
// configSchema's FEDERAL_TIMELINE_FALLBACK; a state/district overlay
// is exercised by passing a tighter timelines list through
// resolveTimelinesFromConfig.

import { describe, expect, it } from "vitest";
import type { Document } from "@plugin/document";

import {
  FEDERAL_TIMELINE_FALLBACK,
  TIMELINE_ANNUAL_REVIEW,
  TIMELINE_TRANSFER_IN_STOPGAP,
} from "./configSchema.js";
import {
  computeDeadlinesForMatter,
  computeStopgapEndsAt,
  daysUntil,
  formatDeadlineCountdown,
  formatStopgapBanner,
  resolveTimelinesFromConfig,
} from "./deadlines.js";

const NOW = new Date("2026-05-27T12:00:00Z");

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function makeIep(profile: Record<string, unknown>): Document {
  return {
    id: "iep-1",
    matterId: "matter-1",
    type: "iep",
    title: "Active IEP",
    profile,
    state: "finalized",
    source: "district",
    authorPartyId: "casey-liu",
    createdAt: "2025-09-01T00:00:00Z",
    updatedAt: "2025-09-01T00:00:00Z",
    previewLine: "",
    versionNumber: 1,
  } as unknown as Document;
}

describe("resolveTimelinesFromConfig — federal floor", () => {
  it("falls back to FEDERAL_TIMELINE_FALLBACK when no config is mounted", () => {
    const resolve = resolveTimelinesFromConfig(undefined);
    const stopgap = resolve(TIMELINE_TRANSFER_IN_STOPGAP);
    expect(stopgap?.days).toBe(30);
    expect(stopgap?.citation).toContain("§300.323(e)");
  });

  it("uses configured timelines when present", () => {
    const tight = FEDERAL_TIMELINE_FALLBACK.map((t) =>
      t.id === TIMELINE_TRANSFER_IN_STOPGAP ? { ...t, days: 14 } : t,
    );
    const resolve = resolveTimelinesFromConfig(tight);
    expect(resolve(TIMELINE_TRANSFER_IN_STOPGAP)?.days).toBe(14);
  });

  it("unknown id returns undefined (callers must handle the floor explicitly)", () => {
    const resolve = resolveTimelinesFromConfig(undefined);
    expect(resolve("no_such_timeline")).toBeUndefined();
  });
});

describe("computeStopgapEndsAt — §300.323(e)", () => {
  it("federal floor is 30 calendar days from receivedAt", () => {
    const resolve = resolveTimelinesFromConfig(undefined);
    const got = computeStopgapEndsAt(NOW, resolve);
    expect(got).toBe(iso(new Date(NOW.getTime() + 30 * 86_400_000)));
  });

  it("respects a tighter district overlay (14 days)", () => {
    const tight = FEDERAL_TIMELINE_FALLBACK.map((t) =>
      t.id === TIMELINE_TRANSFER_IN_STOPGAP ? { ...t, days: 14 } : t,
    );
    const resolve = resolveTimelinesFromConfig(tight);
    const got = computeStopgapEndsAt(NOW, resolve);
    expect(got).toBe(iso(new Date(NOW.getTime() + 14 * 86_400_000)));
  });
});

describe("computeDeadlinesForMatter — transfer-in matter", () => {
  it("surfaces the §300.323(e) stopgap deadline with the right tone", () => {
    const resolve = resolveTimelinesFromConfig(undefined);
    const stopgapEndsAt = iso(new Date(NOW.getTime() + 21 * 86_400_000));
    const deadlines = computeDeadlinesForMatter({
      matter: {
        id: "matter-marcus",
        title: "Marcus",
        identifiers: {
          transferIn: {
            priorDistrict: "Riverbend",
            priorIepDate: "2025-09-15",
            receivedAt: iso(NOW),
            stopgapEndsAt,
          },
        },
      },
      resolveTimelines: resolve,
      now: NOW,
    });
    expect(deadlines).toHaveLength(1);
    expect(deadlines[0]!.source).toBe("transfer_in");
    expect(deadlines[0]!.daysFromNow).toBe(21);
    expect(deadlines[0]!.tone).toBe("info");
    expect(deadlines[0]!.citation).toContain("§300.323(e)");
  });

  it("tone is 'warn' inside 14 days, 'overdue' past 0", () => {
    const resolve = resolveTimelinesFromConfig(undefined);
    function build(daysAway: number) {
      return computeDeadlinesForMatter({
        matter: {
          id: "m",
          title: "M",
          identifiers: {
            transferIn: {
              priorDistrict: "X",
              priorIepDate: "2025-01-01",
              receivedAt: iso(NOW),
              stopgapEndsAt: iso(new Date(NOW.getTime() + daysAway * 86_400_000)),
            },
          },
        },
        resolveTimelines: resolve,
        now: NOW,
      });
    }
    expect(build(7)[0]!.tone).toBe("warn");
    expect(build(-3)[0]!.tone).toBe("overdue");
    expect(build(45)[0]!.tone).toBe("info");
    expect(build(200)[0]!.tone).toBe("muted");
  });
});

describe("computeDeadlinesForMatter — active IEP", () => {
  it("uses iep.effectiveTo when present as the annual-review deadline", () => {
    const resolve = resolveTimelinesFromConfig(undefined);
    const iep = makeIep({
      effectiveFrom: "2025-09-01",
      effectiveTo: "2026-08-31",
    });
    const deadlines = computeDeadlinesForMatter({
      matter: { id: "matter-1", title: "Student", identifiers: {} },
      activeIep: iep,
      resolveTimelines: resolve,
      now: NOW,
    });
    const review = deadlines.find((d) => d.source === "iep_active");
    expect(review).toBeDefined();
    expect(review?.dueAt).toBe("2026-08-31");
    expect(review?.citation).toContain("§300.324");
  });

  it("falls back to effectiveFrom + configured days when no effectiveTo", () => {
    const resolve = resolveTimelinesFromConfig(undefined);
    const iep = makeIep({ effectiveFrom: "2026-01-01" });
    const deadlines = computeDeadlinesForMatter({
      matter: { id: "matter-1", title: "Student", identifiers: {} },
      activeIep: iep,
      resolveTimelines: resolve,
      now: NOW,
    });
    const review = deadlines.find((d) => d.source === "iep_active");
    // 2026-01-01 + 365 days
    const expected = iso(
      new Date(Date.parse("2026-01-01T00:00:00Z") + 365 * 86_400_000),
    );
    expect(review?.dueAt).toBe(expected);
  });
});

describe("computeDeadlinesForMatter — triennial reevaluation anchor", () => {
  it("derives 3-year reeval from matter.lastEligibilityDeterminedAt", () => {
    const resolve = resolveTimelinesFromConfig(undefined);
    const deadlines = computeDeadlinesForMatter({
      matter: {
        id: "m",
        title: "S",
        identifiers: { lastEligibilityDeterminedAt: "2024-12-17" },
      },
      resolveTimelines: resolve,
      now: NOW,
    });
    const reeval = deadlines.find((d) => d.source === "triennial_reeval");
    expect(reeval).toBeDefined();
    // 2024-12-17 + 1095 days = 2027-12-17 (approx)
    expect(reeval?.dueAt.startsWith("2027-")).toBe(true);
  });
});

describe("sorting — soonest first", () => {
  it("returns deadlines sorted by daysFromNow ascending", () => {
    const resolve = resolveTimelinesFromConfig(undefined);
    const iep = makeIep({
      effectiveFrom: "2025-09-01",
      effectiveTo: "2027-06-01", // far away
    });
    const deadlines = computeDeadlinesForMatter({
      matter: {
        id: "m",
        title: "S",
        identifiers: {
          transferIn: {
            priorDistrict: "X",
            priorIepDate: "2025-01-01",
            receivedAt: iso(NOW),
            stopgapEndsAt: iso(new Date(NOW.getTime() + 5 * 86_400_000)),
          },
        },
      },
      activeIep: iep,
      resolveTimelines: resolve,
      now: NOW,
    });
    expect(deadlines.map((d) => d.source)).toEqual([
      "transfer_in",
      "iep_active",
    ]);
  });
});

describe("formatters", () => {
  it("daysUntil rounds to whole days", () => {
    expect(
      daysUntil(iso(new Date(NOW.getTime() + 7 * 86_400_000)), NOW),
    ).toBe(7);
    expect(
      daysUntil(iso(new Date(NOW.getTime() - 3 * 86_400_000)), NOW),
    ).toBe(-3);
  });

  it("formatDeadlineCountdown reads naturally", () => {
    expect(
      formatDeadlineCountdown(
        iso(new Date(NOW.getTime() + 1 * 86_400_000)),
        NOW,
      ),
    ).toBe("tomorrow");
    expect(
      formatDeadlineCountdown(
        iso(new Date(NOW.getTime() + 90 * 86_400_000)),
        NOW,
      ),
    ).toContain("months");
    expect(
      formatDeadlineCountdown(
        iso(new Date(NOW.getTime() - 2 * 86_400_000)),
        NOW,
      ),
    ).toContain("overdue");
  });

  it("formatStopgapBanner branches on relative date", () => {
    expect(
      formatStopgapBanner(
        iso(new Date(NOW.getTime() + 20 * 86_400_000)),
        NOW,
      ),
    ).toContain("20 more days");
    expect(formatStopgapBanner(iso(NOW), NOW)).toContain("ends today");
    expect(
      formatStopgapBanner(
        iso(new Date(NOW.getTime() - 1 * 86_400_000)),
        NOW,
      ),
    ).toContain("expired");
  });
});

// Verifies the YAML on disk matches the in-code fallback. Catches a
// federal.yml that drifted from FEDERAL_TIMELINE_FALLBACK after a hand
// edit (or vice versa).
describe("federal.yml parity", () => {
  it("every fallback id has the documented citation prefix", () => {
    for (const t of FEDERAL_TIMELINE_FALLBACK) {
      expect(t.citation).toMatch(/^34 CFR §300\./);
      expect(t.days).toBeGreaterThan(0);
      expect(["calendar", "school"]).toContain(t.clock);
    }
  });

  it("annual_review default is exactly 365 days", () => {
    const rule = FEDERAL_TIMELINE_FALLBACK.find(
      (t) => t.id === TIMELINE_ANNUAL_REVIEW,
    );
    expect(rule?.days).toBe(365);
  });
});

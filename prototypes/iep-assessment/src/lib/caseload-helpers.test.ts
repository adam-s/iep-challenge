// Pinning the pure caseload helpers. These are extracted from
// queries/caseload.ts so vitest can verify the boundary cases without
// a database — those boundaries drive the dashboard's trend arrows
// and stale tile.

import { describe, expect, it } from "vitest";
import { decideTrend, isStale } from "./caseload-helpers";

describe("decideTrend", () => {
  it("returns flat when (recent + prior) is below the floor", () => {
    expect(decideTrend(0, 0)).toBe("flat");
    expect(decideTrend(1, 0)).toBe("flat");
    expect(decideTrend(0, 2)).toBe("flat"); // would have been "down" without the floor
    expect(decideTrend(1, 1)).toBe("flat");
  });

  it("uses the explicit minSamples argument", () => {
    expect(decideTrend(2, 0, 5)).toBe("flat");
    expect(decideTrend(2, 0, 1)).toBe("up");
  });

  it("returns up / down / flat at the boundary and beyond", () => {
    expect(decideTrend(3, 0)).toBe("up");
    expect(decideTrend(0, 3)).toBe("down");
    expect(decideTrend(2, 1)).toBe("up");
    expect(decideTrend(1, 2)).toBe("down");
    expect(decideTrend(2, 2)).toBe("flat"); // tied above the floor
  });
});

describe("isStale", () => {
  const NOW = new Date("2026-05-09T00:00:00Z").getTime();

  it("treats null lastLoggedAt as stale", () => {
    expect(isStale(null, 14, NOW)).toBe(true);
  });

  it("uses >= so day-14-exactly is stale", () => {
    // Exactly 14 days ago
    const fourteenDaysAgo = new Date(NOW - 14 * 86_400_000).toISOString();
    expect(isStale(fourteenDaysAgo, 14, NOW)).toBe(true);
    // Slightly less than 14 days
    const justUnder = new Date(NOW - 14 * 86_400_000 + 1000).toISOString();
    expect(isStale(justUnder, 14, NOW)).toBe(false);
  });

  it("respects the threshold parameter", () => {
    const tenDaysAgo = new Date(NOW - 10 * 86_400_000).toISOString();
    expect(isStale(tenDaysAgo, 7, NOW)).toBe(true);
    expect(isStale(tenDaysAgo, 14, NOW)).toBe(false);
  });
});

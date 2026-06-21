import { describe, expect, it } from "vitest";
import { buildPrefill } from "./prefill";

function m(daysAgo: number, value: string | null, rubric: string | null = null) {
  return {
    capturedAt: new Date(Date.now() - daysAgo * 86_400_000),
    value,
    rubric,
  };
}

describe("buildPrefill", () => {
  it("returns null when there are no measurements", () => {
    expect(
      buildPrefill({
        goalStatement: "g",
        baseline: "60",
        target: "100",
        measurements: [],
      }),
    ).toBeNull();
  });

  it("detects upward trend and at-target status", () => {
    const r = buildPrefill({
      goalStatement: "Reading fluency",
      baseline: "60 WCPM",
      target: "100 WCPM",
      measurements: [m(28, "62"), m(21, "70"), m(14, "82"), m(7, "92"), m(0, "104")],
    });
    expect(r).not.toBeNull();
    expect(r!.trend).toBe("up");
    expect(r!.narrative).toMatch(/Trending upward/);
    expect(r!.narrative).toMatch(/At\/above target/);
    expect(r!.measurementCount).toBe(5);
  });

  it("detects flat trend below target", () => {
    const r = buildPrefill({
      goalStatement: "Math",
      baseline: "50",
      target: "90",
      measurements: [m(14, "61"), m(7, "60"), m(0, "62")],
    });
    expect(r!.trend).toBe("flat");
    expect(r!.narrative).toMatch(/flat/);
    expect(r!.narrative).toMatch(/Below target/);
  });

  it("handles non-numeric measurements without inventing trend", () => {
    const r = buildPrefill({
      goalStatement: "Behavior",
      baseline: null,
      target: null,
      measurements: [
        m(7, null, "emerging"),
        m(0, null, "developing"),
      ],
    });
    expect(r!.trend).toBe("insufficient_data");
    expect(r!.narrative).toMatch(/Captured 2 measurements/);
    expect(r!.narrative).toMatch(/emerging/);
    expect(r!.narrative).toMatch(/developing/);
  });
});

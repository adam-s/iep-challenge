import { describe, expect, it } from "vitest";
import {
  TRIENNIAL_APPROACHING_DAYS,
  classifyTriennial,
} from "./triennial";

function daysBefore(asOf: Date, days: number): Date {
  return new Date(asOf.getTime() - days * 86_400_000);
}

describe("classifyTriennial", () => {
  const asOf = new Date("2026-05-12T00:00:00Z");

  it("returns null when there is no prior eligibility timestamp", () => {
    expect(classifyTriennial(null, asOf)).toBeNull();
  });

  it("is 'current' more than 90 days before the 3-year mark", () => {
    // Eligibility 2y ago → ~365 days until 3-year mark → 'current'.
    const last = daysBefore(asOf, 365 * 2);
    const r = classifyTriennial(last, asOf)!;
    expect(r.band).toBe("current");
    expect(r.daysUntilDue).toBeGreaterThan(TRIENNIAL_APPROACHING_DAYS);
  });

  it("flips to 'approaching' inside the 90-day window", () => {
    // Eligibility 3y - 60d ago → 60 days until 3-year mark.
    const threeYearsAgo = new Date(asOf);
    threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - 3);
    const last = new Date(threeYearsAgo.getTime() + 60 * 86_400_000);
    const r = classifyTriennial(last, asOf)!;
    expect(r.band).toBe("approaching");
    expect(r.daysUntilDue).toBeGreaterThanOrEqual(0);
    expect(r.daysUntilDue).toBeLessThanOrEqual(TRIENNIAL_APPROACHING_DAYS);
  });

  it("flips to 'overdue' past the 3-year mark", () => {
    // Eligibility 3y + 10d ago → daysUntilDue ≈ -10.
    const threeYearsAgo = new Date(asOf);
    threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - 3);
    const last = new Date(threeYearsAgo.getTime() - 10 * 86_400_000);
    const r = classifyTriennial(last, asOf)!;
    expect(r.band).toBe("overdue");
    expect(r.daysUntilDue).toBeLessThan(0);
  });

  it("exact day-90 boundary lands in 'approaching'", () => {
    const threeYearsAgo = new Date(asOf);
    threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - 3);
    const last = new Date(
      threeYearsAgo.getTime() + TRIENNIAL_APPROACHING_DAYS * 86_400_000,
    );
    const r = classifyTriennial(last, asOf)!;
    expect(r.band).toBe("approaching");
  });

  it("exact day-91 boundary lands in 'current'", () => {
    const threeYearsAgo = new Date(asOf);
    threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - 3);
    const last = new Date(
      threeYearsAgo.getTime() + (TRIENNIAL_APPROACHING_DAYS + 1) * 86_400_000,
    );
    const r = classifyTriennial(last, asOf)!;
    expect(r.band).toBe("current");
  });
});

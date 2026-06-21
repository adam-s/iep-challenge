import { describe, expect, it } from "vitest";
import { classifyTriennial } from "./triennial";

function utc(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

describe("classifyTriennial", () => {
  it("returns null when there's no prior eligibility on file", () => {
    expect(classifyTriennial(null, utc("2026-05-01"))).toBeNull();
  });

  it("classifies a recent eligibility as current", () => {
    // 2 years ago → ~365 days until due → well outside the 90-day band
    const r = classifyTriennial(utc("2024-05-01"), utc("2026-05-01"));
    expect(r?.band).toBe("current");
    expect(r!.daysUntilDue).toBeGreaterThan(90);
  });

  it("classifies within 90 days of the 3-year mark as approaching", () => {
    // 2 years 9 months ago → ~92 days from due. Pick precisely 80 days
    // out by setting asOf 2 years 9 months 20 days after anchor.
    const last = utc("2023-08-01");
    const asOf = utc("2026-05-13"); // ~80 days before 2026-08-01 due
    const r = classifyTriennial(last, asOf);
    expect(r?.band).toBe("approaching");
    expect(r!.daysUntilDue).toBeLessThanOrEqual(90);
    expect(r!.daysUntilDue).toBeGreaterThanOrEqual(0);
  });

  it("classifies past the 3-year mark as overdue with negative daysUntilDue", () => {
    const last = utc("2022-01-15");
    const asOf = utc("2026-05-01");
    const r = classifyTriennial(last, asOf);
    expect(r?.band).toBe("overdue");
    expect(r!.daysUntilDue).toBeLessThan(0);
  });

  it("exactly on the due date is approaching (boundary at 0)", () => {
    const last = utc("2023-05-01");
    const asOf = utc("2026-05-01");
    const r = classifyTriennial(last, asOf);
    expect(r?.band).toBe("approaching");
    expect(r!.daysUntilDue).toBe(0);
  });
});

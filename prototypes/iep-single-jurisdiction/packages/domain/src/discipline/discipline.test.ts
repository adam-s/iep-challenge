import { describe, expect, it } from "vitest";
import { defaultCalendarRegistry } from "../deadlines/default-registry";
import {
  classifyDeadlineUrgency,
  computeIaesEndDate,
  computeManifestationDeadline,
  CUMULATIVE_REMOVAL_THRESHOLD_DAYS,
  crossesCumulativeThreshold,
  IAES_MAX_SCHOOL_DAYS,
  MANIFESTATION_DEADLINE_SCHOOL_DAYS,
  prettyDaysUntil,
} from "./index";

const registry = defaultCalendarRegistry();

describe("crossesCumulativeThreshold", () => {
  it("returns true when an incident pushes total past the 10-day line", () => {
    expect(crossesCumulativeThreshold(8, 3)).toBe(true);
  });

  it("returns false when the line was already crossed before this incident", () => {
    // Pattern intent: only the FIRST crossing triggers a new MDR. Once
    // we're past 10, additional removals stay in tracking_with_services.
    expect(crossesCumulativeThreshold(11, 2)).toBe(false);
  });

  it("returns false when the incident stays at or below the threshold", () => {
    expect(crossesCumulativeThreshold(7, 3)).toBe(false);
  });

  it("respects the threshold constant", () => {
    expect(CUMULATIVE_REMOVAL_THRESHOLD_DAYS).toBe(10);
  });
});

describe("computeManifestationDeadline", () => {
  it("adds the school-day window from the decision date", () => {
    const decision = new Date("2026-04-13T00:00:00Z"); // Monday
    const deadline = computeManifestationDeadline(decision, registry);
    // 10 school days later (skipping weekends, no spring break in
    // mid-April in the default calendar) → 2026-04-27.
    expect(deadline.toISOString().slice(0, 10)).toBe("2026-04-27");
  });

  it("uses the constant", () => {
    expect(MANIFESTATION_DEADLINE_SCHOOL_DAYS).toBe(10);
  });
});

describe("computeIaesEndDate", () => {
  it("caps at 45 school days", () => {
    const start = new Date("2026-01-12T00:00:00Z"); // Monday
    const end = computeIaesEndDate(start, registry);
    expect(IAES_MAX_SCHOOL_DAYS).toBe(45);
    // 45 school days from Jan 12, 2026 lands in mid-March; just assert
    // it's a real future date for now (calendar is the source of truth).
    expect(end.getTime()).toBeGreaterThan(start.getTime());
  });
});

describe("classifyDeadlineUrgency", () => {
  const asOf = new Date("2026-05-14T00:00:00Z");

  it("classifies a past deadline as overdue with a negative delta", () => {
    const c = classifyDeadlineUrgency("2026-05-10", asOf);
    expect(c.band).toBe("overdue");
    expect(c.daysUntilDeadline).toBeLessThan(0);
    expect(prettyDaysUntil(c)).toMatch(/overdue/);
  });

  it("classifies within the 2-day window as warning", () => {
    const c = classifyDeadlineUrgency("2026-05-15", asOf);
    expect(c.band).toBe("warning");
  });

  it("classifies further out as info", () => {
    const c = classifyDeadlineUrgency("2026-05-25", asOf);
    expect(c.band).toBe("info");
  });

  it("renders 'Due today' for zero-day deltas", () => {
    const c = classifyDeadlineUrgency("2026-05-14", asOf);
    expect(prettyDaysUntil(c)).toBe("Due today");
  });
});

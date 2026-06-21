import { describe, expect, it } from "vitest";
import { deriveAnnualReviewState } from "./annualReviewDerivation.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = "2026-05-24T12:00:00.000Z";
const nowMs = Date.parse(NOW);

function isoNDaysAgo(n: number): string {
  return new Date(nowMs - n * DAY_MS).toISOString();
}

describe("deriveAnnualReviewState (G5)", () => {
  it("returns no_finalized when there are no finalized meetings", () => {
    const r = deriveAnnualReviewState({
      finalizedMeetingTimestamps: [],
      now: NOW,
    });
    expect(r.bucket).toBe("no_finalized");
    expect(r.mostRecentFinalizedAt).toBeUndefined();
    expect(r.daysSinceFinalized).toBeUndefined();
  });

  it("recently_done when finalized < 180 days ago", () => {
    const r = deriveAnnualReviewState({
      finalizedMeetingTimestamps: [isoNDaysAgo(100)],
      now: NOW,
    });
    expect(r.bucket).toBe("recently_done");
    expect(r.daysSinceFinalized).toBe(100);
    expect(r.daysToAnnual).toBe(265);
  });

  it("approaching when finalized between 180 and 305 days ago", () => {
    const r = deriveAnnualReviewState({
      finalizedMeetingTimestamps: [isoNDaysAgo(200)],
      now: NOW,
    });
    expect(r.bucket).toBe("approaching");
  });

  it("due when finalized between 305 and 365 days ago", () => {
    const r = deriveAnnualReviewState({
      finalizedMeetingTimestamps: [isoNDaysAgo(340)],
      now: NOW,
    });
    expect(r.bucket).toBe("due");
    expect(r.daysToAnnual).toBe(25);
  });

  it("overdue when finalized > 365 days ago — daysToAnnual goes negative", () => {
    const r = deriveAnnualReviewState({
      finalizedMeetingTimestamps: [isoNDaysAgo(400)],
      now: NOW,
    });
    expect(r.bucket).toBe("overdue");
    expect(r.daysToAnnual).toBe(-35);
  });

  it("uses the MOST RECENT finalization when multiple are provided", () => {
    const r = deriveAnnualReviewState({
      finalizedMeetingTimestamps: [
        isoNDaysAgo(800), // 2+ years ago
        isoNDaysAgo(50), // recent
        isoNDaysAgo(500), // 1.5 years ago
      ],
      now: NOW,
    });
    expect(r.bucket).toBe("recently_done");
    expect(r.daysSinceFinalized).toBe(50);
  });

  it("nextAnnualBy is the 365-day anniversary of the most-recent finalization", () => {
    const finalizedAt = isoNDaysAgo(100);
    const r = deriveAnnualReviewState({
      finalizedMeetingTimestamps: [finalizedAt],
      now: NOW,
    });
    const expected = new Date(
      Date.parse(finalizedAt) + 365 * DAY_MS,
    ).toISOString();
    expect(r.nextAnnualBy).toBe(expected);
  });

  it("skips unparseable timestamps gracefully", () => {
    const r = deriveAnnualReviewState({
      finalizedMeetingTimestamps: ["not-an-iso", isoNDaysAgo(100)],
      now: NOW,
    });
    expect(r.bucket).toBe("recently_done");
    expect(r.daysSinceFinalized).toBe(100);
  });
});

// Boundary table for the caseload "Last logged" column.

import { describe, expect, it } from "vitest";
import { formatRelative } from "./format-relative";

const NOW = new Date("2026-05-09T12:00:00Z").getTime();

describe("formatRelative", () => {
  it("returns em-dash for null", () => {
    expect(formatRelative(null, NOW)).toBe("—");
  });

  it("collapses sub-minute spans to 'just now'", () => {
    const t = new Date(NOW - 30_000).toISOString();
    expect(formatRelative(t, NOW)).toBe("just now");
  });

  it("formats minutes for spans under an hour", () => {
    const t = new Date(NOW - 30 * 60_000).toISOString();
    expect(formatRelative(t, NOW)).toBe("30m ago");
  });

  it("formats hours for spans under a day", () => {
    const t = new Date(NOW - 5 * 3600_000).toISOString();
    expect(formatRelative(t, NOW)).toBe("5h ago");
  });

  it("formats days under the 14-day threshold", () => {
    const t = new Date(NOW - 13 * 86_400_000).toISOString();
    expect(formatRelative(t, NOW)).toBe("13d ago");
  });

  it("falls back to a locale date at and beyond 14 days", () => {
    const t = new Date(NOW - 14 * 86_400_000).toISOString();
    // Different runtimes format differently (en-US vs en-GB); only
    // assert the shape doesn't include the "Nd ago" pattern, since
    // that's the regression we care about.
    expect(formatRelative(t, NOW)).not.toMatch(/d ago$/);
    // Should include the year so the user can disambiguate seasons.
    expect(formatRelative(t, NOW)).toMatch(/2026/);
  });
});

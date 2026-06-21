import { describe, it, expect } from "vitest";
import { realClock, frozenClock, readFrozenClockFromEnv } from "./clock";

describe("clock", () => {
  it("realClock advances with wall time", async () => {
    // Use a tight assertion so a stuck clock (returns the same epoch on
    // every call, e.g. a cached `new Date()`) fails. 25ms gives generous
    // slack on slow CI runners while staying strict in practice.
    const a = realClock.now();
    await new Promise((r) => setTimeout(r, 25));
    const b = realClock.now();
    expect(b.getTime()).toBeGreaterThan(a.getTime());
  });

  it("frozenClock returns the same instant on each call", () => {
    const t = new Date("2026-05-15T12:00:00.000Z");
    const c = frozenClock(t);
    expect(c.now().toISOString()).toBe(t.toISOString());
    expect(c.now().toISOString()).toBe(t.toISOString());
  });

  it("readFrozenClockFromEnv parses a valid ISO timestamp", () => {
    const c = readFrozenClockFromEnv("2026-05-15T12:00:00.000Z");
    expect(c).not.toBeNull();
    expect(c!.now().toISOString()).toBe("2026-05-15T12:00:00.000Z");
  });

  it("readFrozenClockFromEnv returns null for absent or invalid values", () => {
    expect(readFrozenClockFromEnv(undefined)).toBeNull();
    expect(readFrozenClockFromEnv("")).toBeNull();
    expect(readFrozenClockFromEnv("not a date")).toBeNull();
  });
});

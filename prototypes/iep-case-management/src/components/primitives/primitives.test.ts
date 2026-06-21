import { describe, expect, it } from "vitest";
import { tryNumber } from "./VitalsTrendStrip";
import { pathnameMatches } from "./HeaderTabs";

describe("VitalsTrendStrip.tryNumber", () => {
  it("returns null for nullish values", () => {
    expect(tryNumber(null)).toBeNull();
  });
  it("parses bare integers", () => {
    expect(tryNumber("78")).toBe(78);
  });
  it("parses percent strings", () => {
    expect(tryNumber("82%")).toBe(82);
  });
  it("parses rubric fractions as decimals", () => {
    expect(tryNumber("3/5")).toBeCloseTo(0.6);
    expect(tryNumber("4/4")).toBe(1);
  });
  it("strips whitespace before parsing", () => {
    expect(tryNumber(" 88 ")).toBe(88);
  });
  it("returns null for non-numeric text", () => {
    expect(tryNumber("met")).toBeNull();
    expect(tryNumber("approaching mastery")).toBeNull();
  });
  it("returns null when denominator is zero", () => {
    expect(tryNumber("3/0")).toBeNull();
  });
});

describe("HeaderTabs.pathnameMatches", () => {
  it("matches exact paths", () => {
    expect(pathnameMatches("/students/abc", "/students/abc")).toBe(true);
  });
  it("does not match different base routes", () => {
    expect(pathnameMatches("/students/abc", "/ieps/xyz")).toBe(false);
  });
  it("matches deeper sub-routes against a 3-segment href prefix", () => {
    // On /ieps/xyz/notify, the "/ieps/xyz/notify" tab should be active.
    expect(
      pathnameMatches("/ieps/xyz/notify/foo", "/ieps/xyz/notify"),
    ).toBe(true);
  });
  it("does not let /ieps/xyz match /ieps/xyz/notify (2-segment href)", () => {
    // On /ieps/xyz/notify, the parent "/ieps/xyz" tab should NOT swallow
    // it — the more-specific tab wins.
    expect(pathnameMatches("/ieps/xyz/notify", "/ieps/xyz")).toBe(false);
  });
  it("ignores query strings on the href", () => {
    expect(pathnameMatches("/pwn/new", "/pwn/new?student=abc")).toBe(true);
  });
});

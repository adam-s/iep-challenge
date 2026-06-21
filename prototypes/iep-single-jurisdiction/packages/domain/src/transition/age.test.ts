import { describe, expect, it } from "vitest";
import { ageOnDate, hasReachedAge } from "./age";

describe("ageOnDate", () => {
  it("returns null when DOB is missing", () => {
    expect(ageOnDate(null, new Date())).toBeNull();
    expect(ageOnDate(undefined, new Date())).toBeNull();
  });

  it("returns null when DOB is unparseable", () => {
    expect(ageOnDate("not-a-date", new Date("2026-04-13Z"))).toBeNull();
  });

  it("computes whole years between birth and reference date", () => {
    // Born 2010-05-14. As of 2026-04-13 they are 15 (birthday hasn't
    // occurred yet this year).
    expect(ageOnDate("2010-05-14", new Date("2026-04-13Z"))).toBe(15);
    // On the day of birthday they tick over to 16.
    expect(ageOnDate("2010-05-14", new Date("2026-05-14Z"))).toBe(16);
    // After birthday.
    expect(ageOnDate("2010-05-14", new Date("2026-09-01Z"))).toBe(16);
  });

  it("accepts Date inputs", () => {
    expect(ageOnDate(new Date("2008-01-01Z"), new Date("2026-04-13Z"))).toBe(
      18,
    );
  });
});

describe("hasReachedAge", () => {
  it("compares correctly across the threshold birthday", () => {
    // Born 2009-04-14. Day before birthday (2026-04-13) — still 16.
    expect(hasReachedAge("2009-04-14", new Date("2026-04-13Z"), 17)).toBe(
      false,
    );
    // On birthday (2026-04-14) — flips to 17.
    expect(hasReachedAge("2009-04-14", new Date("2026-04-14Z"), 17)).toBe(
      true,
    );
    // After birthday — clearly 17+.
    expect(hasReachedAge("2009-04-14", new Date("2026-09-01Z"), 17)).toBe(
      true,
    );
    // Younger student doesn't qualify.
    expect(hasReachedAge("2010-04-14", new Date("2026-04-13Z"), 17)).toBe(
      false,
    );
  });

  it("returns false for a missing DOB rather than throwing", () => {
    expect(hasReachedAge(null, new Date(), 18)).toBe(false);
  });
});

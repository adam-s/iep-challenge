import { describe, expect, it } from "vitest";
import {
  ageOnDate,
  hasReachedAge,
  transitionAgeBucket,
} from "./age";

const NOW = new Date(Date.UTC(2026, 4, 12)); // 2026-05-12

describe("ageOnDate", () => {
  it("returns null for null / undefined / empty dob", () => {
    expect(ageOnDate(null, NOW)).toBeNull();
    expect(ageOnDate(undefined, NOW)).toBeNull();
    expect(ageOnDate("", NOW)).toBeNull();
  });

  it("returns null for unparseable dob", () => {
    expect(ageOnDate("not-a-date", NOW)).toBeNull();
  });

  it("computes age for an ISO date string", () => {
    expect(ageOnDate("2012-05-12", NOW)).toBe(14);
  });

  it("subtracts a year when birthday is later this year", () => {
    expect(ageOnDate("2012-05-13", NOW)).toBe(13);
    expect(ageOnDate("2012-06-01", NOW)).toBe(13);
  });

  it("does not subtract when birthday already passed this year", () => {
    expect(ageOnDate("2012-05-11", NOW)).toBe(14);
    expect(ageOnDate("2012-01-01", NOW)).toBe(14);
  });

  it("handles a leap-year DOB (Feb 29)", () => {
    // born 2008-02-29; on 2026-05-12 they are 18.
    expect(ageOnDate("2008-02-29", NOW)).toBe(18);
  });

  it("accepts a Date object", () => {
    expect(ageOnDate(new Date(Date.UTC(2009, 0, 1)), NOW)).toBe(17);
  });

  it("handles dob with full ISO timestamp", () => {
    expect(ageOnDate("2010-05-12T00:00:00Z", NOW)).toBe(16);
  });
});

describe("hasReachedAge", () => {
  it("is true on the birthday", () => {
    expect(hasReachedAge("2012-05-12", NOW, 14)).toBe(true);
  });

  it("is false the day before the birthday", () => {
    expect(hasReachedAge("2012-05-13", NOW, 14)).toBe(false);
  });

  it("is false when dob is null", () => {
    expect(hasReachedAge(null, NOW, 14)).toBe(false);
  });
});

describe("transitionAgeBucket", () => {
  it("unknown for null dob", () => {
    expect(transitionAgeBucket(null, NOW)).toBe("unknown");
  });

  it("under_14 for 13-year-old", () => {
    expect(transitionAgeBucket("2013-05-12", NOW)).toBe("under_14");
  });

  it("14_15 for ages 14 and 15", () => {
    expect(transitionAgeBucket("2012-05-12", NOW)).toBe("14_15");
    expect(transitionAgeBucket("2011-05-12", NOW)).toBe("14_15");
  });

  it("16 for age 16", () => {
    expect(transitionAgeBucket("2010-05-12", NOW)).toBe("16");
  });

  it("17 for age 17", () => {
    expect(transitionAgeBucket("2009-05-12", NOW)).toBe("17");
  });

  it("18_plus for age 18 and up", () => {
    expect(transitionAgeBucket("2008-05-12", NOW)).toBe("18_plus");
    expect(transitionAgeBucket("2000-05-12", NOW)).toBe("18_plus");
  });
});

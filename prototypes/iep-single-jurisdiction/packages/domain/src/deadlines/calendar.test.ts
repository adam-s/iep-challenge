import { describe, expect, it } from "vitest";
import type { DistrictCalendarRegistry } from "./calendar";
import {
  addCalendarDays,
  addSchoolDays,
  addYears,
  countSchoolDaysBetween,
  isSchoolDay,
  nextSchoolYearStart,
  resolveCalendarFor,
  schoolDaysUntilEoy,
} from "./calendar";

// Small, hand-built registry for predictable arithmetic. Two years
// back-to-back; one mid-year holiday in 2025-08-25.
const REGISTRY: DistrictCalendarRegistry = {
  calendars: [
    {
      schoolYear: "2025-2026",
      firstInstructionalDay: "2025-08-18",
      lastInstructionalDay: "2026-06-05",
      // 2025-08-25 (Mon) is a holiday; 2025-11-26..28 (Wed-Fri) Thanksgiving.
      nonInstructionalDates: [
        "2025-08-25",
        "2025-11-26",
        "2025-11-27",
        "2025-11-28",
      ],
    },
    {
      schoolYear: "2026-2027",
      firstInstructionalDay: "2026-08-17",
      lastInstructionalDay: "2027-06-04",
      nonInstructionalDates: [],
    },
  ],
};

function utc(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

describe("isSchoolDay", () => {
  it("Mon-Fri inside the calendar is a school day", () => {
    expect(isSchoolDay(utc("2025-08-18"), REGISTRY)).toBe(true); // Mon (first day)
    expect(isSchoolDay(utc("2025-08-22"), REGISTRY)).toBe(true); // Fri
  });
  it("Saturday and Sunday are never school days", () => {
    expect(isSchoolDay(utc("2025-08-23"), REGISTRY)).toBe(false); // Sat
    expect(isSchoolDay(utc("2025-08-24"), REGISTRY)).toBe(false); // Sun
  });
  it("holidays are not school days", () => {
    expect(isSchoolDay(utc("2025-08-25"), REGISTRY)).toBe(false); // Mon holiday
    expect(isSchoolDay(utc("2025-11-26"), REGISTRY)).toBe(false);
  });
  it("summer (between calendars) is never a school day", () => {
    expect(isSchoolDay(utc("2026-07-15"), REGISTRY)).toBe(false);
  });
  it("dates before the first registered year aren't school days", () => {
    expect(isSchoolDay(utc("2024-09-01"), REGISTRY)).toBe(false);
  });
});

describe("addSchoolDays", () => {
  it("adding 0 returns the anchor", () => {
    const anchor = utc("2025-08-19");
    expect(addSchoolDays(anchor, 0, REGISTRY).toISOString()).toBe(
      anchor.toISOString(),
    );
  });

  it("skips weekends", () => {
    // Fri 2025-08-22 + 1 school day = Mon 2025-08-25 (holiday) → Tue 2025-08-26
    const out = addSchoolDays(utc("2025-08-22"), 1, REGISTRY);
    expect(out.toISOString().slice(0, 10)).toBe("2025-08-26");
  });

  it("walks across summer break into the next calendar", () => {
    // Wed 2026-06-03 + 4 school days = next year's first instructional day
    // (2026-08-17) + 1 school day = Tue 2026-08-18.
    // From Wed 2026-06-03: Thu 2026-06-04, Fri 2026-06-05 (last day), then
    // summer break (skipped), then Mon 2026-08-17 (school day count 3),
    // Tue 2026-08-18 (4).
    const out = addSchoolDays(utc("2026-06-03"), 4, REGISTRY);
    expect(out.toISOString().slice(0, 10)).toBe("2026-08-18");
  });

  it("45-school-day arithmetic from a mid-year consent lands inside the year, not in summer", () => {
    // 2025-09-08 (Mon) + 45 school days, no extra holidays beyond
    // Thanksgiving in the window — should land in November.
    const out = addSchoolDays(utc("2025-09-08"), 45, REGISTRY);
    expect(out.getUTCFullYear()).toBe(2025);
    expect(out.getUTCMonth()).toBe(10); // November (0-indexed)
  });

  it("refuses negative n", () => {
    expect(() => addSchoolDays(utc("2025-08-18"), -1, REGISTRY)).toThrow();
  });

  it("throws if it can't find n school days within the hard limit", () => {
    // 5 school days requested, but tight 3-day hardLimit can't fit a
    // school week.
    expect(() =>
      addSchoolDays(utc("2025-08-18"), 5, REGISTRY, 3),
    ).toThrow(/could not find/);
  });
});

describe("addCalendarDays", () => {
  it("is a plain +n days, not calendar-aware", () => {
    const out = addCalendarDays(utc("2025-08-22"), 3);
    expect(out.toISOString().slice(0, 10)).toBe("2025-08-25");
  });
});

describe("addYears", () => {
  it("preserves the calendar day on common years", () => {
    expect(addYears(utc("2025-03-15"), 3).toISOString().slice(0, 10)).toBe(
      "2028-03-15",
    );
  });
  it("rolls Feb 29 → Feb 28 on non-leap target years", () => {
    expect(addYears(utc("2024-02-29"), 3).toISOString().slice(0, 10)).toBe(
      "2027-02-28",
    );
  });
});

describe("countSchoolDaysBetween", () => {
  it("returns 0 when start > end", () => {
    expect(
      countSchoolDaysBetween(utc("2025-08-20"), utc("2025-08-18"), REGISTRY),
    ).toBe(0);
  });
  it("counts a normal school week (Mon-Fri) as 5", () => {
    expect(
      countSchoolDaysBetween(utc("2025-09-01"), utc("2025-09-05"), REGISTRY),
    ).toBe(5);
  });
  it("excludes weekends and holidays", () => {
    // 2025-08-18 Mon ... 2025-08-29 Fri (12 calendar days):
    //   instructional Mon-Fri × 2 weeks = 10, minus holiday 2025-08-25 = 9
    expect(
      countSchoolDaysBetween(utc("2025-08-18"), utc("2025-08-29"), REGISTRY),
    ).toBe(9);
  });
});

describe("schoolDaysUntilEoy", () => {
  it("returns the count from asOf through the last instructional day", () => {
    // 2026-06-02 (Tue) through 2026-06-05 (Fri) = 4 school days.
    expect(schoolDaysUntilEoy(utc("2026-06-02"), REGISTRY)).toBe(4);
  });
  it("returns null when asOf is outside any calendar (summer)", () => {
    expect(schoolDaysUntilEoy(utc("2026-07-15"), REGISTRY)).toBeNull();
  });
});

describe("nextSchoolYearStart", () => {
  it("returns the first instructional day of the next calendar", () => {
    const out = nextSchoolYearStart(utc("2026-07-01"), REGISTRY);
    expect(out?.toISOString().slice(0, 10)).toBe("2026-08-17");
  });
  it("returns null when there's no future calendar", () => {
    expect(nextSchoolYearStart(utc("2027-09-01"), REGISTRY)).toBeNull();
  });
});

describe("resolveCalendarFor", () => {
  it("picks the matching school year", () => {
    expect(resolveCalendarFor(utc("2026-01-15"), REGISTRY)?.schoolYear).toBe(
      "2025-2026",
    );
    expect(resolveCalendarFor(utc("2026-10-01"), REGISTRY)?.schoolYear).toBe(
      "2026-2027",
    );
  });
  it("returns null outside any registered year", () => {
    expect(resolveCalendarFor(utc("2026-07-15"), REGISTRY)).toBeNull();
  });
});

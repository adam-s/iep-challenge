import { describe, expect, it } from "vitest";
import {
  addCalendarDays,
  addSchoolDays,
  addYears,
  countSchoolDaysBetween,
  type DistrictCalendarRegistry,
  isSchoolDay,
} from "./calendar";
import { nextDeadline, worstDeadline } from "./calculator";

const REGISTRY: DistrictCalendarRegistry = {
  calendars: [
    {
      schoolYear: "2025-2026",
      firstInstructionalDay: "2025-08-18", // Monday
      lastInstructionalDay: "2026-05-29", // Friday
      nonInstructionalDates: [
        "2025-09-01", // Labor Day Mon
        "2025-11-26", // Thanksgiving Wed
        "2025-11-27", // Thanksgiving Thu
        "2025-11-28", // Thanksgiving Fri
        "2025-12-22", // winter break start (Mon)
        "2025-12-23",
        "2025-12-24",
        "2025-12-25",
        "2025-12-26",
        "2025-12-29",
        "2025-12-30",
        "2025-12-31",
        "2026-01-01",
        "2026-01-02",
        "2026-03-09", // spring break Mon
        "2026-03-10",
        "2026-03-11",
        "2026-03-12",
        "2026-03-13",
      ],
    },
    {
      schoolYear: "2026-2027",
      firstInstructionalDay: "2026-08-17",
      lastInstructionalDay: "2027-05-28",
      nonInstructionalDates: [],
    },
  ],
};

describe("calendar primitives", () => {
  it("Monday during school year is a school day", () => {
    expect(isSchoolDay(new Date("2025-09-15"), REGISTRY)).toBe(true);
  });

  it("Saturday is not a school day", () => {
    expect(isSchoolDay(new Date("2025-09-13"), REGISTRY)).toBe(false);
  });

  it("Labor Day (listed non-instructional) is not a school day", () => {
    expect(isSchoolDay(new Date("2025-09-01"), REGISTRY)).toBe(false);
  });

  it("July (summer between school years) is not a school day", () => {
    expect(isSchoolDay(new Date("2025-07-15"), REGISTRY)).toBe(false);
  });

  it("addSchoolDays skips weekends and holidays", () => {
    // Mon 2025-09-01 is Labor Day (non-instructional). +5 school days from
    // Fri 2025-08-29 = M(skip) Tu W Th F M = Mon 2025-09-08.
    const start = new Date("2025-08-29");
    const result = addSchoolDays(start, 5, REGISTRY);
    expect(result.toISOString().slice(0, 10)).toBe("2025-09-08");
  });

  it("addSchoolDays rolls across summer break correctly", () => {
    // Anchor on last day of school 2025-2026 (Fri 2026-05-29). +1 school day
    // skips the entire summer and lands on first day of 2026-2027 (Mon 2026-08-17).
    const result = addSchoolDays(new Date("2026-05-29"), 1, REGISTRY);
    expect(result.toISOString().slice(0, 10)).toBe("2026-08-17");
  });

  it("addCalendarDays is straight forward", () => {
    expect(addCalendarDays(new Date("2025-09-15"), 30).toISOString().slice(0, 10)).toBe(
      "2025-10-15",
    );
  });

  it("addYears handles leap-year Feb-29 rollback", () => {
    // 2024-02-29 + 1 year → 2025-02-28
    expect(addYears(new Date("2024-02-29"), 1).toISOString().slice(0, 10)).toBe("2025-02-28");
  });

  it("countSchoolDaysBetween counts inclusive", () => {
    // 2025-08-18 (Mon) → 2025-08-22 (Fri) = 5 school days.
    expect(
      countSchoolDaysBetween(new Date("2025-08-18"), new Date("2025-08-22"), REGISTRY),
    ).toBe(5);
  });
});

describe("nextDeadline — OBL-001 FIIE (45 school days + absence extension)", () => {
  it("returns 45 school days from consent, no absences", () => {
    const consentDate = new Date("2025-09-02");
    const result = nextDeadline("OBL-001", consentDate, {
      calendar: REGISTRY,
      asOf: consentDate,
    });
    expect(result.unitUsed).toBe("school_days");
    expect(result.window).toBe(45);
    // 45 school days from 2025-09-02 walks past Labor Day (already past),
    // Thanksgiving week (3 non-instr), and lands somewhere in early Nov.
    // Just verify the deadline is after the 45-calendar-day mark
    // (Oct 17) — must be later because we skipped weekends + holidays.
    expect(result.deadline.getTime()).toBeGreaterThan(
      new Date("2025-10-17").getTime(),
    );
  });

  it("extends by FULL absence count per 19 TAC §89.1011(d)(1) when absences ≥ 3", () => {
    const consentDate = new Date("2025-09-02");
    const noAbs = nextDeadline("OBL-001", consentDate, {
      calendar: REGISTRY,
      asOf: consentDate,
      student: { fiieAbsenceDays: 0 },
    });
    const withAbs = nextDeadline("OBL-001", consentDate, {
      calendar: REGISTRY,
      asOf: consentDate,
      student: { fiieAbsenceDays: 7 }, // +7 days (full count, not 7-3=4)
    });
    expect(withAbs.deadline.getTime()).toBeGreaterThan(noAbs.deadline.getTime());
    // Primary text: "extended by a number of school days equal to the number
    // of school days during that period on which the student has been absent".
    expect(withAbs.notes.join(" ")).toMatch(/7 school-day\(s\) extension/);
  });

  it("triggers extension at the 3-day threshold (not at the 4-day threshold)", () => {
    const consentDate = new Date("2025-09-02");
    const twoAbs = nextDeadline("OBL-001", consentDate, {
      calendar: REGISTRY,
      asOf: consentDate,
      student: { fiieAbsenceDays: 2 },
    });
    const threeAbs = nextDeadline("OBL-001", consentDate, {
      calendar: REGISTRY,
      asOf: consentDate,
      student: { fiieAbsenceDays: 3 },
    });
    // 2 absences: no extension
    expect(twoAbs.notes.join(" ")).not.toMatch(/extension/);
    // 3 absences: extension by 3
    expect(threeAbs.notes.join(" ")).toMatch(/3 school-day\(s\) extension/);
    expect(threeAbs.deadline.getTime()).toBeGreaterThan(twoAbs.deadline.getTime());
  });
});

describe("nextDeadline — OBL-001 summer rollover (TEC §29.004(a-1))", () => {
  // School year 2025-2026 in REGISTRY ends 2026-05-29.

  it("does NOT trigger rollover when consent is early in the year", () => {
    // Sept consent: plenty of school days left → normal 45-school-day flow.
    const consent = new Date("2025-09-02");
    const result = nextDeadline("OBL-001", consent, {
      calendar: REGISTRY,
      asOf: consent,
    });
    expect(result.notes.join(" ")).not.toMatch(/summer rollover/);
    // Deadline still lands within the same school year.
    expect(result.deadline.toISOString().slice(0, 10) <= "2026-05-29").toBe(
      true,
    );
  });

  it("DOES trigger rollover when consent is late enough that 45 school days would cross EOY", () => {
    // Mid-May consent: fewer than 45 school days remain → rollover.
    const consent = new Date("2026-05-04");
    const result = nextDeadline("OBL-001", consent, {
      calendar: REGISTRY,
      asOf: consent,
    });
    expect(result.notes.join(" ")).toMatch(/summer rollover/);
    // Deadline rolls to June 30 of consent year.
    expect(result.deadline.toISOString().slice(0, 10)).toBe("2026-06-30");
    // Receiving-ARD note carries the 15-school-day-of-next-year date.
    expect(result.notes.join(" ")).toMatch(/Receiving ARD due/);
  });

  it("rollover overrides FIIE absence extension (June 30 cap stands)", () => {
    const consent = new Date("2026-05-04");
    const result = nextDeadline("OBL-001", consent, {
      calendar: REGISTRY,
      asOf: consent,
      student: { fiieAbsenceDays: 7 },
    });
    expect(result.deadline.toISOString().slice(0, 10)).toBe("2026-06-30");
    expect(result.notes.join(" ")).toMatch(/7 FIIE absence-days noted/);
  });
});

describe("nextDeadline — OBL-002 post-FIE ARD (30 calendar days)", () => {
  it("returns 30 calendar days regardless of weekends/holidays", () => {
    const fieComplete = new Date("2025-09-15");
    const result = nextDeadline("OBL-002", fieComplete, {
      calendar: REGISTRY,
      asOf: fieComplete,
    });
    expect(result.deadline.toISOString().slice(0, 10)).toBe("2025-10-15");
  });

  it("uses normal 30-day flow when the 30th day still lands in the school year", () => {
    const fieComplete = new Date("2026-04-15");
    const result = nextDeadline("OBL-002", fieComplete, {
      calendar: REGISTRY,
      asOf: fieComplete,
    });
    expect(result.deadline.toISOString().slice(0, 10)).toBe("2026-05-15");
    expect(result.notes.join(" ")).not.toMatch(/summer carve-out/);
  });

  it("applies §89.1011(g) summer carve-out when the 30-day deadline lands outside the school year", () => {
    // FIE complete on 2026-05-25 → 30 calendar days = 2026-06-24 (summer).
    // Carve-out: ARD due by 15th school day of next school year (starts 2026-08-17).
    const fieComplete = new Date("2026-05-25");
    const result = nextDeadline("OBL-002", fieComplete, {
      calendar: REGISTRY,
      asOf: fieComplete,
    });
    expect(result.notes.join(" ")).toMatch(/summer carve-out/);
    // The rolled deadline should be after the next-year first instructional day.
    expect(result.deadline.toISOString().slice(0, 10) >= "2026-08-17").toBe(
      true,
    );
  });
});

describe("nextDeadline — OBL-004 annual ARD (365 calendar days)", () => {
  it("returns 365 days from prior ARD", () => {
    const last = new Date("2025-03-01");
    const result = nextDeadline("OBL-004", last, {
      calendar: REGISTRY,
      asOf: last,
    });
    expect(result.deadline.toISOString().slice(0, 10)).toBe("2026-03-01");
  });
});

describe("nextDeadline — OBL-019 ARD recess (10 school days)", () => {
  it("rolls across spring break correctly", () => {
    // Recess invoked Fri 2026-03-06; spring break is week of 2026-03-09 to 2026-03-13.
    // 10 school days from 2026-03-06 should skip those 5 non-instructional days
    // and land on Fri 2026-03-27 or thereabouts.
    const recess = new Date("2026-03-06");
    const result = nextDeadline("OBL-019", recess, {
      calendar: REGISTRY,
      asOf: recess,
    });
    expect(result.unitUsed).toBe("school_days");
    expect(result.deadline.toISOString().slice(0, 10)).toBe("2026-03-27");
  });
});

describe("nextDeadline — OBL-057 cumulative removal", () => {
  it("tightens deadline when prior removals exist", () => {
    const removalDay1 = new Date("2025-09-15");
    const fresh = nextDeadline("OBL-057", removalDay1, {
      calendar: REGISTRY,
      asOf: removalDay1,
      student: { cumulativeRemovalDays: 0 },
    });
    const carryover = nextDeadline("OBL-057", removalDay1, {
      calendar: REGISTRY,
      asOf: removalDay1,
      student: { cumulativeRemovalDays: 7 },
    });
    // fresh = anchor + 10 school days; carryover = anchor + 3 school days.
    expect(carryover.deadline.getTime()).toBeLessThan(fresh.deadline.getTime());
    expect(carryover.notes.join(" ")).toMatch(/3 remaining/);
  });
});

describe("nextDeadline — OBL-058 manifestation determination (10 school days)", () => {
  it("walks 10 school days from placement change", () => {
    const change = new Date("2026-01-20");
    const result = nextDeadline("OBL-058", change, {
      calendar: REGISTRY,
      asOf: change,
    });
    // 2026-01-20 Tue + 10 school days: T W Th F M T W Th F M T = Tue 2026-02-03.
    expect(result.deadline.toISOString().slice(0, 10)).toBe("2026-02-03");
  });
});

describe("nextDeadline — alertLevel classification", () => {
  it("flags overdue when daysUntil is negative", () => {
    const result = nextDeadline("OBL-004", new Date("2024-01-01"), {
      calendar: REGISTRY,
      asOf: new Date("2026-05-11"),
    });
    expect(result.alertLevel).toBe("overdue");
  });

  it("flags imminent when within the smallest alert window", () => {
    const ardDate = new Date("2025-05-15");
    const asOf = addCalendarDays(ardDate, 360); // 5 days before annual deadline
    const result = nextDeadline("OBL-004", ardDate, {
      calendar: REGISTRY,
      asOf,
    });
    expect(result.alertLevel).toBe("imminent");
  });
});

describe("worstDeadline", () => {
  it("returns the obligation with the smallest daysUntil", () => {
    const a = nextDeadline("OBL-002", new Date("2026-05-01"), {
      calendar: REGISTRY,
      asOf: new Date("2026-05-11"),
    });
    const b = nextDeadline("OBL-004", new Date("2025-05-15"), {
      calendar: REGISTRY,
      asOf: new Date("2026-05-11"),
    });
    expect(worstDeadline([a, b])?.oblId).toBe(b.daysUntil < a.daysUntil ? "OBL-004" : "OBL-002");
  });
});

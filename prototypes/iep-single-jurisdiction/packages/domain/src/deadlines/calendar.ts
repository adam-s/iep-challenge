/**
 * District instructional calendar — the operational definition of
 * "school day" for Texas timeline arithmetic. Per ADR-0002 + TEC
 * §29.004(a-2):
 *   - days between lastInstructionalDay and firstInstructionalDay
 *     (summer) are NOT school days
 *   - nonInstructionalDates within the school year (holidays / breaks /
 *     staff-development days) are NOT school days
 *   - everything else (Mon–Fri inclusive, by default) IS a school day
 *
 * Substrate for OBL-003 (summer rollover for post-FIE ARD —
 * TEC §29.004(a-1)): schoolDaysUntilEoy() answers "would the 45-day
 * FIIE clock cross out of the instructional year?" so the consumer
 * can roll the deadline to June 30 and surface a 15th-school-day
 * receiving-ARD note in the next year. The consumer branch
 * (decideObl003Branch in the prototype) hasn't been lifted yet —
 * primitive only.
 *
 * Lifted from prototypes/iep-case-management/src/lib/deadlines/calendar.ts
 * with no semantic changes — pure functions over a registry shape that
 * a tenant config can replace.
 */

export interface DistrictCalendar {
  schoolYear: string; // e.g. "2025-2026"
  firstInstructionalDay: string; // ISO date YYYY-MM-DD
  lastInstructionalDay: string;
  /** Non-instructional dates within the school year (excluding summer). */
  nonInstructionalDates: string[];
}

export interface DistrictCalendarRegistry {
  /** Chronological. resolveCalendarFor() walks until it finds a cover. */
  calendars: DistrictCalendar[];
}

const MS_PER_DAY = 86_400_000;

function asUtcDate(d: Date | string): Date {
  const dt = typeof d === "string" ? new Date(d) : d;
  return new Date(
    Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()),
  );
}

function isoDay(d: Date): string {
  return asUtcDate(d).toISOString().slice(0, 10);
}

export function resolveCalendarFor(
  date: Date,
  registry: DistrictCalendarRegistry,
): DistrictCalendar | null {
  const day = isoDay(date);
  for (const c of registry.calendars) {
    if (day >= c.firstInstructionalDay && day <= c.lastInstructionalDay)
      return c;
  }
  return null;
}

export function isSchoolDay(
  date: Date,
  registry: DistrictCalendarRegistry,
): boolean {
  const d = asUtcDate(date);
  const dow = d.getUTCDay();
  if (dow === 0 || dow === 6) return false; // Sat/Sun
  const cal = resolveCalendarFor(d, registry);
  if (!cal) return false; // outside any school year = summer / between calendars
  const iso = isoDay(d);
  if (cal.nonInstructionalDates.includes(iso)) return false;
  return true;
}

/**
 * Add `n` school days to `anchor`, walking forward across calendar
 * boundaries (handles summer-break rollover automatically). If `anchor`
 * is itself not a school day, the first school day on or after `anchor`
 * is treated as day 0 of the count.
 *
 * The default cap is one year of calendar days — enough to cover any
 * legitimate IDEA / TEC timeline (the longest is 60 school days). A
 * malformed registry that can't yield school days bails fast, instead
 * of synchronously burning CPU on the request thread.
 */
export function addSchoolDays(
  anchor: Date,
  n: number,
  registry: DistrictCalendarRegistry,
  hardLimitDays = 365,
): Date {
  if (n < 0) throw new Error("addSchoolDays: n must be non-negative");
  if (n === 0) return asUtcDate(anchor);
  let cursor = asUtcDate(anchor);
  let counted = 0;
  let walked = 0;
  while (counted < n) {
    cursor = new Date(cursor.getTime() + MS_PER_DAY);
    walked += 1;
    if (walked > hardLimitDays) {
      throw new Error(
        `addSchoolDays: could not find ${n} school days within ${hardLimitDays} calendar days of ${isoDay(anchor)} — check the calendar registry`,
      );
    }
    if (isSchoolDay(cursor, registry)) counted += 1;
  }
  return cursor;
}

export function addCalendarDays(anchor: Date, n: number): Date {
  return new Date(asUtcDate(anchor).getTime() + n * MS_PER_DAY);
}

/**
 * Add `n` years to `anchor`. Handles Feb-29 → Feb-28 rollover when the
 * target year isn't a leap year.
 */
export function addYears(anchor: Date, n: number): Date {
  const a = asUtcDate(anchor);
  const y = a.getUTCFullYear() + n;
  const m = a.getUTCMonth();
  const d = a.getUTCDate();
  const candidate = new Date(Date.UTC(y, m, d));
  if (candidate.getUTCMonth() !== m) {
    // Day overflowed into next month (Feb 29 → Mar 1 on non-leap).
    return new Date(Date.UTC(y, m + 1, 0));
  }
  return candidate;
}

/** Count instructional school days in [start, end] inclusive. */
export function countSchoolDaysBetween(
  start: Date,
  end: Date,
  registry: DistrictCalendarRegistry,
): number {
  let s = asUtcDate(start);
  const e = asUtcDate(end);
  if (s > e) return 0;
  let count = 0;
  while (s <= e) {
    if (isSchoolDay(s, registry)) count += 1;
    s = new Date(s.getTime() + MS_PER_DAY);
  }
  return count;
}

/**
 * School days remaining in the current school year from `asOf`
 * (inclusive) through that year's lastInstructionalDay. Returns null
 * outside any calendar — caller decides whether "summer" means
 * rollover or no-school-year-yet.
 */
export function schoolDaysUntilEoy(
  asOf: Date,
  registry: DistrictCalendarRegistry,
): number | null {
  const cal = resolveCalendarFor(asOf, registry);
  if (!cal) return null;
  const eoy = asUtcDate(cal.lastInstructionalDay);
  return countSchoolDaysBetween(asOf, eoy, registry);
}

export function nextSchoolYearStart(
  asOf: Date,
  registry: DistrictCalendarRegistry,
): Date | null {
  const day = isoDay(asOf);
  for (const c of registry.calendars) {
    if (c.firstInstructionalDay > day)
      return asUtcDate(c.firstInstructionalDay);
  }
  return null;
}

export const __testing = { asUtcDate, isoDay };

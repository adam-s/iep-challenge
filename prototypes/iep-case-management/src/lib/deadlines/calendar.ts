/**
 * District instructional calendar — the operational definition of "school day"
 * for Texas timeline arithmetic. Per ADR-0002 + TEC §29.004(a-2):
 *   - days between lastInstructionalDay and firstInstructionalDay (summer)
 *     are NOT school days
 *   - nonInstructionalDates within the school year (holidays / breaks /
 *     staff-development days) are NOT school days
 *   - everything else (Mon–Fri inclusive, by default) IS a school day
 */

export interface DistrictCalendar {
  schoolYear: string; // e.g. "2025-2026"
  firstInstructionalDay: string; // ISO date
  lastInstructionalDay: string; // ISO date
  /** Non-instructional dates within the school year (excluding summer). */
  nonInstructionalDates: string[];
}

export interface DistrictCalendarRegistry {
  /** All calendars in chronological order; resolveSchoolYear() picks one. */
  calendars: DistrictCalendar[];
}

const MS_PER_DAY = 86_400_000;

function asUtcDate(d: Date | string): Date {
  const dt = typeof d === "string" ? new Date(d) : d;
  // Strip to UTC midnight so arithmetic is calendar-day aligned.
  return new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()));
}

function isoDay(d: Date): string {
  return asUtcDate(d).toISOString().slice(0, 10);
}

/** Locate the calendar covering `date`, if any. */
export function resolveCalendarFor(
  date: Date,
  registry: DistrictCalendarRegistry,
): DistrictCalendar | null {
  const day = isoDay(date);
  for (const c of registry.calendars) {
    if (day >= c.firstInstructionalDay && day <= c.lastInstructionalDay) return c;
  }
  return null;
}

/** True if `date` is an instructional school day per the registry. */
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
 * Add `n` school days to `anchor`, walking forward across calendar boundaries
 * (handles summer-break rollover automatically since out-of-calendar days
 * simply do not count).
 *
 * If `n` is 0, returns `anchor`. If `anchor` is itself not a school day, the
 * first school day on or after `anchor` is treated as day 0 of the count.
 */
export function addSchoolDays(
  anchor: Date,
  n: number,
  registry: DistrictCalendarRegistry,
  hardLimitDays = 365 * 4,
): Date {
  if (n < 0) throw new Error("addSchoolDays: n must be non-negative");
  let cursor = asUtcDate(anchor);
  let counted = 0;
  let walked = 0;
  while (counted < n) {
    cursor = new Date(cursor.getTime() + MS_PER_DAY);
    walked += 1;
    if (walked > hardLimitDays) {
      throw new Error(
        `addSchoolDays: could not find ${n} school days within ${hardLimitDays} calendar days of ${isoDay(anchor)} — check calendar registry`,
      );
    }
    if (isSchoolDay(cursor, registry)) counted += 1;
  }
  return cursor;
}

/** Add `n` calendar days. Returns a new Date at UTC midnight. */
export function addCalendarDays(anchor: Date, n: number): Date {
  return new Date(asUtcDate(anchor).getTime() + n * MS_PER_DAY);
}

/**
 * Add `n` years to `anchor`. Handles Feb-29 → Feb-28 rollover.
 */
export function addYears(anchor: Date, n: number): Date {
  const a = asUtcDate(anchor);
  const y = a.getUTCFullYear() + n;
  const m = a.getUTCMonth();
  const d = a.getUTCDate();
  // Detect Feb-29 anchor; on non-leap target year, fall back to Feb-28.
  const candidate = new Date(Date.UTC(y, m, d));
  if (candidate.getUTCMonth() !== m) {
    // Day rolled into next month (e.g., Feb 29 → Mar 1 on non-leap year).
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
 * School days remaining in the current school year, counting from `asOf`
 * (inclusive) through that year's `lastInstructionalDay` (inclusive). If
 * `asOf` doesn't fall within any calendar in the registry (e.g. summer,
 * gap between school years), returns `null` — the caller decides whether
 * to treat that as "rollover already happened" or "no school year yet."
 *
 * Used by OBL-003 (Texas summer rollover): the timeline resolver checks
 * `schoolDaysUntilEoy(consent) < 45` to decide whether to apply the
 * normal 45-school-day flow or the TEC §29.004(a-1) alternate (report
 * due by June 30; receiving ARD by 15th school day of next year).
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

/**
 * The first instructional day of the *next* school year after `asOf`.
 * Returns `null` if no future calendar exists in the registry. Used by
 * the OBL-002 summer carve-out and OBL-003 receiving-ARD math.
 */
export function nextSchoolYearStart(
  asOf: Date,
  registry: DistrictCalendarRegistry,
): Date | null {
  const day = isoDay(asOf);
  for (const c of registry.calendars) {
    if (c.firstInstructionalDay > day) return asUtcDate(c.firstInstructionalDay);
  }
  return null;
}

export const __testing = { asUtcDate, isoDay };

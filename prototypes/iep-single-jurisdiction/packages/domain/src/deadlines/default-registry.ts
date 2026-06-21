import type {
  DistrictCalendar,
  DistrictCalendarRegistry,
} from "./calendar";

/**
 * Default district calendar registry — placeholder for any tenant that
 * hasn't configured a real per-district calendar yet. Modeled on a
 * typical Texas school-year pattern (third Monday in August → early
 * June) with approximated non-instructional dates.
 *
 * Reaches three school years either side of "today" so the registry
 * has coverage for any active FIIE clock or annual-review window in
 * the past or upcoming.
 */
function buildDefaultCalendar(schoolYearStart: number): DistrictCalendar {
  const start = `${schoolYearStart}-08-22`;
  const end = `${schoolYearStart + 1}-06-05`;
  return {
    schoolYear: `${schoolYearStart}-${schoolYearStart + 1}`,
    firstInstructionalDay: start,
    lastInstructionalDay: end,
    nonInstructionalDates: [
      `${schoolYearStart}-09-01`, // Labor Day (approx.)
      `${schoolYearStart}-11-26`, // Thanksgiving Wed
      `${schoolYearStart}-11-27`, // Thanksgiving Thu
      `${schoolYearStart}-11-28`, // Thanksgiving Fri
      `${schoolYearStart}-12-22`,
      `${schoolYearStart}-12-23`,
      `${schoolYearStart}-12-24`,
      `${schoolYearStart}-12-25`,
      `${schoolYearStart}-12-26`,
      `${schoolYearStart}-12-29`,
      `${schoolYearStart}-12-30`,
      `${schoolYearStart}-12-31`,
      `${schoolYearStart + 1}-01-01`,
      `${schoolYearStart + 1}-01-02`,
      `${schoolYearStart + 1}-01-19`, // MLK
      `${schoolYearStart + 1}-03-09`,
      `${schoolYearStart + 1}-03-10`,
      `${schoolYearStart + 1}-03-11`,
      `${schoolYearStart + 1}-03-12`,
      `${schoolYearStart + 1}-03-13`,
      `${schoolYearStart + 1}-04-03`, // Good Friday (approx.)
      `${schoolYearStart + 1}-05-25`, // Memorial Day (approx.)
    ],
  };
}

// Year-keyed cache: a server process started in late December and
// still running in mid-January would otherwise compute deadlines
// against the previous year's window. Keying on getUTCFullYear() means
// the registry rolls automatically when the calendar year does.
const cacheByYear = new Map<number, DistrictCalendarRegistry>();
export function defaultCalendarRegistry(): DistrictCalendarRegistry {
  const thisYear = new Date().getUTCFullYear();
  const hit = cacheByYear.get(thisYear);
  if (hit) return hit;
  const registry: DistrictCalendarRegistry = {
    calendars: [
      buildDefaultCalendar(thisYear - 2),
      buildDefaultCalendar(thisYear - 1),
      buildDefaultCalendar(thisYear),
      buildDefaultCalendar(thisYear + 1),
    ],
  };
  cacheByYear.set(thisYear, registry);
  return registry;
}

import type {
  DistrictCalendar,
  DistrictCalendarRegistry,
} from "./calendar";

/**
 * Default district calendar registry — used wherever the prototype needs
 * a school-day computation but the tenant hasn't configured an explicit
 * district calendar yet. Modeled on a typical Texas school-year pattern:
 *
 *   - First instructional day around the third Monday in August
 *   - Last instructional day in early June
 *   - Major non-instructional dates: Labor Day, fall break (TEA fall TPRI
 *     window varies), Thanksgiving (Wed–Fri), winter break (last 2 weeks
 *     of Dec + first week of Jan), MLK, spring break (March), Good Friday,
 *     Memorial Day. These are placeholders; production tenants configure
 *     real per-district calendars.
 *
 * Reaches two school years either side of "today" so the registry has
 * coverage for any active FIIE clock or annual-review window.
 */
function buildDefaultCalendar(schoolYearStart: number): DistrictCalendar {
  const start = `${schoolYearStart}-08-22`;
  const end = `${schoolYearStart + 1}-06-05`;
  return {
    schoolYear: `${schoolYearStart}-${schoolYearStart + 1}`,
    firstInstructionalDay: start,
    lastInstructionalDay: end,
    nonInstructionalDates: [
      // Labor Day (first Monday in September — approximated)
      `${schoolYearStart}-09-01`,
      // Thanksgiving Wed–Fri (fourth Thursday in November — approximated)
      `${schoolYearStart}-11-26`,
      `${schoolYearStart}-11-27`,
      `${schoolYearStart}-11-28`,
      // Winter break (two weeks)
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
      // MLK Day (third Monday in January — approximated)
      `${schoolYearStart + 1}-01-19`,
      // Spring break (second week of March — approximated)
      `${schoolYearStart + 1}-03-09`,
      `${schoolYearStart + 1}-03-10`,
      `${schoolYearStart + 1}-03-11`,
      `${schoolYearStart + 1}-03-12`,
      `${schoolYearStart + 1}-03-13`,
      // Good Friday (approximated, varies)
      `${schoolYearStart + 1}-04-03`,
      // Memorial Day (last Monday in May — approximated)
      `${schoolYearStart + 1}-05-25`,
    ],
  };
}

/**
 * Default registry covering the current school year ± 1. Cached at module
 * scope; safe to share across requests since it's pure data.
 */
let cached: DistrictCalendarRegistry | null = null;
export function defaultCalendarRegistry(): DistrictCalendarRegistry {
  if (cached) return cached;
  const thisYear = new Date().getUTCFullYear();
  cached = {
    calendars: [
      buildDefaultCalendar(thisYear - 1),
      buildDefaultCalendar(thisYear),
      buildDefaultCalendar(thisYear + 1),
    ],
  };
  return cached;
}

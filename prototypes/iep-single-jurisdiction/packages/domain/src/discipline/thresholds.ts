import {
  addSchoolDays,
  type DistrictCalendarRegistry,
} from "../deadlines/calendar";

// 34 CFR §300.530(b) — beyond 10 cumulative school days of removal, the
// district must conduct a manifestation determination before any further
// removal that would change placement.
export const CUMULATIVE_REMOVAL_THRESHOLD_DAYS = 10;

// §300.530(e) — the manifestation determination occurs "within 10 school
// days" of the placement-change decision. The deadline anchor is the
// decision date.
export const MANIFESTATION_DEADLINE_SCHOOL_DAYS = 10;

// §300.530(g) — IAES special-circumstance removal can be up to 45 school
// days regardless of manifestation.
export const IAES_MAX_SCHOOL_DAYS = 45;

// 19 TAC §89.1053(e)(2)–(3) — verbal good-faith effort same day, written
// notice within one school day. We expose the one-school-day cap as a
// constant so the UI countdown can reuse it.
export const RESTRAINT_WRITTEN_NOTICE_SCHOOL_DAYS = 1;

export function computeManifestationDeadline(
  placementChangeDecisionAt: Date,
  registry: DistrictCalendarRegistry,
): Date {
  return addSchoolDays(
    placementChangeDecisionAt,
    MANIFESTATION_DEADLINE_SCHOOL_DAYS,
    registry,
  );
}

export function computeIaesEndDate(
  startDate: Date,
  registry: DistrictCalendarRegistry,
): Date {
  return addSchoolDays(startDate, IAES_MAX_SCHOOL_DAYS, registry);
}

export function crossesCumulativeThreshold(
  priorCumulativeDays: number,
  incidentDurationDays: number,
): boolean {
  return (
    priorCumulativeDays <= CUMULATIVE_REMOVAL_THRESHOLD_DAYS &&
    priorCumulativeDays + incidentDurationDays >
      CUMULATIVE_REMOVAL_THRESHOLD_DAYS
  );
}

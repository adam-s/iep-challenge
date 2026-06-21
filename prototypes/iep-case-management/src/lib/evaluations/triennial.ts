// OBL-005 — triennial reevaluation classifier. Texas + federal: a
// comprehensive reevaluation is due every 3 years from the prior
// eligibility determination, unless waived in writing.
//
// Pure decision function over the most-recent eligibility-determined
// date. The DB query lives in src/db/queries/triennial-triggers.ts and
// hands us per-student `lastEligibilityAt`; this classifier converts
// that to a band the UI renders.

export const TRIENNIAL_WINDOW_YEARS = 3;
/** Approaching = within this many days of the 3-year mark. */
export const TRIENNIAL_APPROACHING_DAYS = 90;

export type TriennialBand = "approaching" | "overdue" | "current";

export type TriennialClassification = {
  band: TriennialBand;
  /** The 3-year-from-anchor due date. */
  dueAt: Date;
  /** Days until (positive) or since (negative) the due date. */
  daysUntilDue: number;
};

function addYears(d: Date, years: number): Date {
  const out = new Date(d.getTime());
  out.setFullYear(out.getFullYear() + years);
  return out;
}

/**
 * Classify a student's triennial status given the timestamp of their
 * most-recent eligibility determination.
 *
 * - `current`: more than 90 days before the 3-year mark
 * - `approaching`: within 90 days of the 3-year mark (but not yet past)
 * - `overdue`: past the 3-year mark
 *
 * If `lastEligibilityAt` is null, the caller should not feed it into
 * this function; we return null so the caller can decide whether to
 * treat "no prior eligibility on file" as a separate state (initial
 * evaluation, transferred-in record gap, etc.).
 */
export function classifyTriennial(
  lastEligibilityAt: Date | null,
  asOf: Date,
): TriennialClassification | null {
  if (!lastEligibilityAt) return null;
  const dueAt = addYears(lastEligibilityAt, TRIENNIAL_WINDOW_YEARS);
  const msUntil = dueAt.getTime() - asOf.getTime();
  const daysUntilDue = Math.floor(msUntil / 86_400_000);
  if (daysUntilDue < 0) return { band: "overdue", dueAt, daysUntilDue };
  if (daysUntilDue <= TRIENNIAL_APPROACHING_DAYS)
    return { band: "approaching", dueAt, daysUntilDue };
  return { band: "current", dueAt, daysUntilDue };
}

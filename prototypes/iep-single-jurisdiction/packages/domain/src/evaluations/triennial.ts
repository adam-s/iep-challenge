// OBL-005 — triennial reevaluation classifier. Texas + federal: a
// comprehensive reevaluation is due every 3 years from the prior
// eligibility determination, unless waived in writing.
//
// Pure function over the most-recent eligibility-determined date.
// The DB query that walks per-student rows lives in @iep/data; this
// converts a `(lastEligibilityAt, asOf)` pair into a band the UI
// renders.

export const TRIENNIAL_WINDOW_YEARS = 3;
/** Approaching = within this many days of the 3-year mark. */
export const TRIENNIAL_APPROACHING_DAYS = 90;

export type TriennialBand = "approaching" | "overdue" | "current";

export interface TriennialClassification {
  band: TriennialBand;
  /** 3-year mark from the anchor. */
  dueAt: Date;
  /** Days until (positive) or since (negative) the due date. */
  daysUntilDue: number;
}

function addYearsLocal(d: Date, years: number): Date {
  const out = new Date(d.getTime());
  out.setUTCFullYear(out.getUTCFullYear() + years);
  return out;
}

/**
 * Classify a student's triennial status given the timestamp of their
 * most-recent eligibility determination.
 *
 *   - `current`: more than 90 days before the 3-year mark
 *   - `approaching`: within 90 days of the 3-year mark, not yet past
 *   - `overdue`: past the 3-year mark
 *
 * If `lastEligibilityAt` is null, returns null — the caller decides
 * whether "no eligibility on file" is an initial-evaluation case, a
 * transferred-in record gap, or a data-quality issue.
 */
export function classifyTriennial(
  lastEligibilityAt: Date | null,
  asOf: Date,
): TriennialClassification | null {
  if (!lastEligibilityAt) return null;
  const dueAt = addYearsLocal(lastEligibilityAt, TRIENNIAL_WINDOW_YEARS);
  const msUntil = dueAt.getTime() - asOf.getTime();
  const daysUntilDue = Math.floor(msUntil / 86_400_000);
  if (daysUntilDue < 0) return { band: "overdue", dueAt, daysUntilDue };
  if (daysUntilDue <= TRIENNIAL_APPROACHING_DAYS)
    return { band: "approaching", dueAt, daysUntilDue };
  return { band: "current", dueAt, daysUntilDue };
}

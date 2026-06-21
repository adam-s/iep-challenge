/**
 * §504 plan workflow — ADR-0006.
 *
 * Distinct from IEP. Operates on `section_504_plans` rows. §504 covers a
 * broader definition of "handicapped" than IDEA's 13 categories. Plans are
 * accommodation-focused (no goal structure required).
 *
 * Workflows here:
 *   - validatePlanForFinalization: gate publication on §104.35 + §104.36
 *     prongs (handicap basis, major life activity, accommodations list,
 *     placement committee, effective date)
 *   - nextReevaluationDate: §104.35(d) — periodic reevaluation (3 years
 *     convention; legal floor is "periodic")
 *   - nextAnnualReviewDate: district convention (OBL-067; not federally
 *     required but standard practice)
 *
 * Dual-eligibility students (section_504_dual_with_idea) carry their
 * accommodations on the IEP, not in a §504 plan; this module is for
 * section_504-only students.
 */

const MS_PER_DAY = 86_400_000;

export interface Section504PlanInput {
  studentId: string;
  handicapBasis: string;
  majorLifeActivityLimited: string;
  accommodations: Array<{
    description: string;
    setting?: string;
    frequency?: string;
    responsiblePartyId?: string;
  }>;
  placementCommittee: Array<{ personId: string; role?: string }>;
  effectiveAt: string; // ISO date
  coordinatorPersonId?: string;
}

export type ValidationResult =
  | { ok: true }
  | { ok: false; reasons: string[] };

const MIN_COMMITTEE_SIZE = 2; // §104.35(c)(3) — "group of persons", at least 2

export function validatePlanForFinalization(
  plan: Section504PlanInput,
): ValidationResult {
  const reasons: string[] = [];
  if (!nonEmpty(plan.handicapBasis))
    reasons.push("§104.3 — handicapBasis is required");
  if (!nonEmpty(plan.majorLifeActivityLimited))
    reasons.push("§104.3 — majorLifeActivityLimited is required");
  if (!plan.accommodations || plan.accommodations.length === 0)
    reasons.push("at least one accommodation must be specified for a §504 plan");
  for (const [i, a] of (plan.accommodations ?? []).entries()) {
    if (!nonEmpty(a.description))
      reasons.push(`accommodations[${i}].description is empty`);
  }
  if (!plan.placementCommittee || plan.placementCommittee.length < MIN_COMMITTEE_SIZE)
    reasons.push(
      `§104.35(c)(3) — placement decision must be made by a group; at least ${MIN_COMMITTEE_SIZE} committee members required`,
    );
  if (!nonEmpty(plan.effectiveAt))
    reasons.push("effectiveAt is required");
  return reasons.length === 0 ? { ok: true } : { ok: false, reasons };
}

/**
 * §104.35(d): periodic reevaluation. Convention is 3 years; districts may
 * use a shorter cadence (e.g. 1 year) if specified in policy. Returns ISO
 * date string.
 */
export function nextReevaluationDate(args: {
  effectiveAt: string;
  cadenceYears?: number;
}): string {
  const cadence = args.cadenceYears ?? 3;
  const d = new Date(args.effectiveAt);
  const y = d.getUTCFullYear() + cadence;
  const m = d.getUTCMonth();
  const day = d.getUTCDate();
  return new Date(Date.UTC(y, m, day)).toISOString().slice(0, 10);
}

/**
 * District-conventional annual review (OBL-067; not federally required).
 * Returns the effective date plus 365 calendar days.
 */
export function nextAnnualReviewDate(args: { effectiveAt: string }): string {
  return new Date(new Date(args.effectiveAt).getTime() + 365 * MS_PER_DAY)
    .toISOString()
    .slice(0, 10);
}

function nonEmpty(s: string | undefined | null): boolean {
  return typeof s === "string" && s.trim().length > 0;
}

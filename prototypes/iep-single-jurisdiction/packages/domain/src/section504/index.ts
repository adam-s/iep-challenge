// §504 plan — distinct from IDEA's IEP. Operates on the
// `section_504_plans` table. §504 covers a broader definition of
// "handicapped" than IDEA's 13 categories; plans are
// accommodation-focused (no measurable annual goals required).
//
// Dual-eligibility students (IDEA + §504) carry their accommodations on
// the IEP — this module is only for §504-only students.

const MS_PER_DAY = 86_400_000;

export interface Section504Accommodation {
  description: string;
  setting?: string;
  frequency?: string;
  responsiblePartyId?: string;
}

export interface Section504CommitteeMember {
  personId: string;
  role?: string;
}

export interface Section504PlanInput {
  studentId: string;
  handicapBasis: string;
  majorLifeActivityLimited: string;
  accommodations: Section504Accommodation[];
  placementCommittee: Section504CommitteeMember[];
  effectiveAt: string; // YYYY-MM-DD
  coordinatorPersonId?: string;
}

export type Section504ValidationResult =
  | { ok: true }
  | { ok: false; reasons: string[] };

// §104.35(c)(3) — "group of persons knowledgeable about the child"; we
// require at least two committee members to meet "group."
const MIN_COMMITTEE_SIZE = 2;

export function validatePlanForFinalization(
  plan: Section504PlanInput,
): Section504ValidationResult {
  const reasons: string[] = [];
  if (!nonEmpty(plan.handicapBasis)) {
    reasons.push("§104.3 — handicap basis is required");
  }
  if (!nonEmpty(plan.majorLifeActivityLimited)) {
    reasons.push("§104.3 — major life activity limited is required");
  }
  if (!plan.accommodations || plan.accommodations.length === 0) {
    reasons.push(
      "at least one accommodation must be specified for a §504 plan",
    );
  }
  for (const [i, a] of (plan.accommodations ?? []).entries()) {
    if (!nonEmpty(a.description)) {
      reasons.push(`accommodation #${i + 1} is missing a description`);
    }
  }
  if (
    !plan.placementCommittee ||
    plan.placementCommittee.length < MIN_COMMITTEE_SIZE
  ) {
    reasons.push(
      `§104.35(c)(3) — placement decision must be made by a group; at least ${MIN_COMMITTEE_SIZE} committee members required`,
    );
  }
  if (!nonEmpty(plan.effectiveAt)) {
    reasons.push("effective date is required");
  }
  return reasons.length === 0 ? { ok: true } : { ok: false, reasons };
}

// §104.35(d) — periodic reevaluation. Convention is 3 years; districts
// may use a shorter cadence.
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

// District-conventional annual review (not federally required). Returns
// the effective date plus 365 calendar days.
export function nextAnnualReviewDate(args: { effectiveAt: string }): string {
  return new Date(new Date(args.effectiveAt).getTime() + 365 * MS_PER_DAY)
    .toISOString()
    .slice(0, 10);
}

function nonEmpty(s: string | undefined | null): boolean {
  return typeof s === "string" && s.trim().length > 0;
}

// OBL-066 — §504 procedural safeguards. Per 34 CFR §104.36 the LEA
// must deliver notice + the four enumerated safeguards (records access,
// impartial hearing, representation, review procedure) at every §504
// decision point: identification, evaluation, placement, reevaluation,
// exit. The data shape tracks per-milestone delivery so the team can
// see at a glance whether any §504 decision happened without notice.

export interface Section504SafeguardsMilestone {
  key: string;
  label: string;
  helper: string;
}

export const SECTION_504_SAFEGUARDS_MILESTONES = [
  {
    key: "identification",
    label: "Identification",
    helper:
      "Notice issued when the student was first identified as a §504 candidate (child-find or referral).",
  },
  {
    key: "evaluation",
    label: "Evaluation",
    helper:
      "Notice issued when §504 evaluation began (or when an evaluation request was acted on).",
  },
  {
    key: "placement",
    label: "Placement",
    helper:
      "Notice issued when the §504 committee made the placement decision under §104.35(c).",
  },
  {
    key: "reevaluation",
    label: "Reevaluation",
    helper: "Notice issued at each periodic reevaluation under §104.35(d).",
  },
  {
    key: "exit",
    label: "Exit",
    helper:
      "Notice issued when §504 services ended (no-longer-eligible, graduation, transfer-out).",
  },
] as const satisfies ReadonlyArray<Section504SafeguardsMilestone>;

export type Section504SafeguardsMilestoneKey =
  (typeof SECTION_504_SAFEGUARDS_MILESTONES)[number]["key"];

export const SECTION_504_SAFEGUARDS_MILESTONE_KEYS =
  SECTION_504_SAFEGUARDS_MILESTONES.map(
    (m) => m.key,
  ) as Section504SafeguardsMilestoneKey[];

export type Section504SafeguardsDeliveryMethod =
  | "hand_delivered"
  | "mailed"
  | "emailed"
  | "secure_portal";

export const SECTION_504_SAFEGUARDS_DELIVERY_METHODS: ReadonlyArray<{
  key: Section504SafeguardsDeliveryMethod;
  label: string;
}> = [
  { key: "hand_delivered", label: "Hand-delivered" },
  { key: "mailed", label: "Mailed" },
  { key: "emailed", label: "Emailed" },
  { key: "secure_portal", label: "Secure portal" },
];

export interface Section504SafeguardsDelivery {
  /** ISO datetime when the notice was delivered. */
  deliveredAt: string;
  deliveryMethod: Section504SafeguardsDeliveryMethod;
  notes?: string;
  recordedBy?: string;
}

// Shape persisted under `section_504_plans.metadata.safeguardsNotices`.
export interface Section504SafeguardsState {
  notices: Partial<
    Record<Section504SafeguardsMilestoneKey, Section504SafeguardsDelivery>
  >;
  updatedAt?: string;
  updatedBy?: string;
}

export function countSafeguardsDelivered(
  state: Section504SafeguardsState | null | undefined,
): number {
  if (!state) return 0;
  let n = 0;
  for (const k of SECTION_504_SAFEGUARDS_MILESTONE_KEYS) {
    if (state.notices?.[k]?.deliveredAt) n += 1;
  }
  return n;
}

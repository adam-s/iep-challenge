// 19 TAC §89.1055(g) — Texas autism supplement. The ARD committee must
// consider each of 11 named strategies for every IEP for an
// autism-eligible student. §89.1055(h) — if a strategy is not included,
// the IEP must state the basis for excluding it.

export const AUTISM_STRATEGIES = [
  "extended_educational_programming",
  "daily_schedules_minimal_unstructured_time",
  "in_home_and_community_based_training",
  "positive_behavior_support_strategies",
  "futures_planning",
  "parent_family_training_and_support",
  "staff_to_student_ratio",
  "communication_interventions",
  "social_skills_support_and_strategies",
  "professional_educator_and_staff_support",
  "teaching_strategies",
] as const;

export type AutismStrategy = (typeof AUTISM_STRATEGIES)[number];

export const AUTISM_STRATEGY_LABEL: Record<AutismStrategy, string> = {
  extended_educational_programming: "Extended educational programming",
  daily_schedules_minimal_unstructured_time:
    "Daily schedules with minimal unstructured time",
  in_home_and_community_based_training:
    "In-home and community-based training",
  positive_behavior_support_strategies: "Positive behavior support strategies",
  futures_planning: "Futures planning",
  parent_family_training_and_support: "Parent / family training and support",
  staff_to_student_ratio: "Suitable staff-to-student ratio",
  communication_interventions: "Communication interventions",
  social_skills_support_and_strategies: "Social skills support and strategies",
  professional_educator_and_staff_support:
    "Professional educator and staff support",
  teaching_strategies: "Peer-reviewed teaching strategies for autism",
};

export interface AutismStrategyEntry {
  considered: boolean;
  included: boolean;
  // Required when considered && !included per §89.1055(h).
  rationaleIfNotIncluded?: string;
}

export interface AutismSupplement {
  strategies: Record<AutismStrategy, AutismStrategyEntry>;
  recordedAt: string;
  recordedByPersonId?: string;
}

export function unconsideredStrategies(
  s: AutismSupplement | null | undefined,
): AutismStrategy[] {
  if (!s) return [...AUTISM_STRATEGIES];
  return AUTISM_STRATEGIES.filter((k) => !s.strategies[k]?.considered);
}

export function missingNotIncludedRationales(
  s: AutismSupplement | null | undefined,
): AutismStrategy[] {
  if (!s) return [];
  return AUTISM_STRATEGIES.filter((k) => {
    const e = s.strategies[k];
    if (!e?.considered) return false;
    if (e.included) return false;
    return !e.rationaleIfNotIncluded?.trim();
  });
}

export interface AutismValidationResult {
  ok: boolean;
  unconsidered: AutismStrategy[];
  missingRationales: AutismStrategy[];
}

export function validateAutismSupplement(
  s: AutismSupplement | null | undefined,
): AutismValidationResult {
  const unc = unconsideredStrategies(s);
  const mr = missingNotIncludedRationales(s);
  return {
    ok: !!s && unc.length === 0 && mr.length === 0,
    unconsidered: unc,
    missingRationales: mr,
  };
}

// OBL-025 — Texas autism supplement. Per 19 TAC §89.1055(g), the ARD
// committee must consider each of 11 named strategies for every IEP
// for an autism-eligible student. Per §89.1055(h), if a strategy is
// not included, the IEP must state that fact and the basis.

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

export type AutismStrategyEntry = {
  considered: boolean;
  included: boolean;
  /** Required if NOT included per §89.1055(h). */
  rationaleIfNotIncluded?: string;
};

export type AutismSupplement = {
  strategies: Record<AutismStrategy, AutismStrategyEntry>;
  recordedAt: string;
  recordedByPersonId?: string;
};

/**
 * §89.1055(g) — every strategy must be considered. Returns the list of
 * strategies that haven't been considered yet (empty list = compliant
 * for the "consideration is mandatory" requirement).
 */
export function unconsideredStrategies(
  supplement: AutismSupplement | null | undefined,
): AutismStrategy[] {
  if (!supplement) return [...AUTISM_STRATEGIES];
  return AUTISM_STRATEGIES.filter((s) => !supplement.strategies[s]?.considered);
}

/**
 * §89.1055(h) — strategies that are NOT included but lack a rationale.
 * These are non-compliant: "the IEP must include a statement to that
 * effect and the basis upon which the determination was made."
 */
export function missingNotIncludedRationales(
  supplement: AutismSupplement | null | undefined,
): AutismStrategy[] {
  if (!supplement) return [];
  return AUTISM_STRATEGIES.filter((s) => {
    const entry = supplement.strategies[s];
    if (!entry?.considered) return false;
    if (entry.included) return false;
    return !entry.rationaleIfNotIncluded?.trim();
  });
}

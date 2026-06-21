// Closed enums + display labels for the discipline domain. Keeping the
// labels here (not at the call site) so two surfaces showing the same
// concept can't drift into near-twins — the "twin courtyards" pattern.

export const DISCIPLINE_REASONS = [
  "behavioral_infraction",
  "code_of_conduct_violation",
  "weapons",
  "drugs",
  "serious_bodily_injury",
  "threat",
  "other",
] as const;
export type DisciplineReason = (typeof DISCIPLINE_REASONS)[number];

export const DISCIPLINE_REASON_LABEL: Record<DisciplineReason, string> = {
  behavioral_infraction: "Behavioral infraction",
  code_of_conduct_violation: "Code of conduct violation",
  weapons: "Weapons (special circumstance)",
  drugs: "Controlled substance (special circumstance)",
  serious_bodily_injury: "Serious bodily injury (special circumstance)",
  threat: "Threat",
  other: "Other",
};

export const DISCIPLINE_PLACEMENT_STATES = [
  "in_placement",
  "removed_short_term",
  "tracking_with_services",
  "stay_put_in_iaes",
  "expelled",
] as const;
export type DisciplinePlacementState =
  (typeof DISCIPLINE_PLACEMENT_STATES)[number];

export const DISCIPLINE_PLACEMENT_STATE_LABEL: Record<
  DisciplinePlacementState,
  string
> = {
  in_placement: "In placement",
  removed_short_term: "Short-term removal",
  tracking_with_services: "Tracking with services (day-11+)",
  stay_put_in_iaes: "Stay-put in IAES",
  expelled: "Expelled",
};

export const MANIFESTATION_OUTCOMES = [
  "pending",
  "yes_manifestation",
  "no_manifestation",
] as const;
export type ManifestationOutcome = (typeof MANIFESTATION_OUTCOMES)[number];

export const MANIFESTATION_OUTCOME_LABEL: Record<
  ManifestationOutcome,
  string
> = {
  pending: "Pending decision",
  yes_manifestation: "Manifestation found",
  no_manifestation: "No manifestation",
};

export const IAES_SPECIAL_CIRCUMSTANCES = [
  "weapons",
  "drugs",
  "serious_bodily_injury",
] as const;
export type IaesSpecialCircumstance =
  (typeof IAES_SPECIAL_CIRCUMSTANCES)[number];

export const IAES_CIRCUMSTANCE_LABEL: Record<IaesSpecialCircumstance, string> =
  {
    weapons: "Weapons (§300.530(g)(1))",
    drugs: "Drugs (§300.530(g)(2))",
    serious_bodily_injury: "Serious bodily injury (§300.530(g)(3))",
  };

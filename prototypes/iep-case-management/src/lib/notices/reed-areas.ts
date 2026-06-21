// §300.305(a)(1)(i) — closed list of evaluation areas the team must
// review when conducting a REED. Source list is conventional Texas
// practice; surface labels in UI come from prettyArea on the eval page.

export const REED_AREAS = [
  "cognitive",
  "academic",
  "behavioral",
  "motor",
  "communication",
  "health",
  "vocational",
] as const;

export type ReedArea = (typeof REED_AREAS)[number];

export const REED_DECISIONS = [
  "no_additional_data_needed",
  "additional_assessment_needed",
  "existing_data_sufficient_with_team_input",
] as const;

export type ReedDecision = (typeof REED_DECISIONS)[number];

export type ReedAreaEntry = {
  decision: ReedDecision;
  rationale?: string;
};

export type ReedAreasMetadata = Record<ReedArea, ReedAreaEntry>;

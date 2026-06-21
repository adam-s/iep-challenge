// 34 CFR §300.305(a)(1)(i) — closed list of evaluation areas the team
// must review when conducting a REED. Source list is conventional
// Texas practice; surface labels come from the page using these keys.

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

export interface ReedAreaEntry {
  decision: ReedDecision;
  rationale?: string;
}

export type ReedAreasMetadata = Record<ReedArea, ReedAreaEntry>;

export const REED_AREA_LABEL: Record<ReedArea, string> = {
  cognitive: "Cognitive",
  academic: "Academic achievement",
  behavioral: "Behavioral / social-emotional",
  motor: "Motor",
  communication: "Communication",
  health: "Health / medical",
  vocational: "Vocational / transition",
};

export const REED_DECISION_LABEL: Record<ReedDecision, string> = {
  no_additional_data_needed: "No additional data needed",
  additional_assessment_needed: "Additional assessment needed",
  existing_data_sufficient_with_team_input:
    "Existing data sufficient (team input)",
};

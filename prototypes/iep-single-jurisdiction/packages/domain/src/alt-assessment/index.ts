// OBL-029 — alternate-assessment justification. Per 34 CFR §300.320(a)(6)(ii),
// when the ARD committee determines a student will take an alternate
// assessment instead of the general statewide assessment for any content
// area, the IEP must record (a) why the student will not participate in
// the general assessment and (b) why the alternate assessment is
// appropriate. For English-learner SPED students an LPAC-joint statement
// is a third field (c) on the EL-language-proficiency decision.
//
// Per TEA *Technical Assistance: IEP Development* (July 2020), p. 26,
// the decision is per content area — a STAAR Alt-2 selection in math
// does not justify alternate participation in reading. Each content area
// gets its own (a)/(b) pair.

export interface AltAssessmentContentArea {
  key: string;
  label: string;
  /** STAAR / state-assessment shorthand for the area. */
  stateAssessmentLabel: string;
}

export const ALT_ASSESSMENT_CONTENT_AREAS = [
  { key: "reading", label: "Reading / Language Arts", stateAssessmentLabel: "STAAR Reading" },
  { key: "math", label: "Mathematics", stateAssessmentLabel: "STAAR Math" },
  { key: "science", label: "Science", stateAssessmentLabel: "STAAR Science" },
  { key: "social_studies", label: "Social Studies", stateAssessmentLabel: "STAAR Social Studies" },
  { key: "writing", label: "Writing", stateAssessmentLabel: "STAAR Writing" },
] as const satisfies ReadonlyArray<AltAssessmentContentArea>;

export type AltAssessmentContentAreaKey =
  (typeof ALT_ASSESSMENT_CONTENT_AREAS)[number]["key"];

export const ALT_ASSESSMENT_CONTENT_AREA_KEYS = ALT_ASSESSMENT_CONTENT_AREAS.map(
  (a) => a.key,
) as AltAssessmentContentAreaKey[];

export type AltAssessmentParticipation =
  | "general"
  | "alternate"
  | "not_participating";

// Per-content-area record. The 3-field justification only applies when
// participation === "alternate"; the rationale fields are required for
// alternate-only and ignored otherwise. EL joint documentation is
// optional at this layer (the ARD-LPAC trigger lives at the EL flag on
// the student, not in this state).
export interface AltAssessmentAreaEntry {
  participation: AltAssessmentParticipation;
  /** (a) 34 CFR §300.320(a)(6)(ii)(A) — why not the general assessment. */
  reasonNotGeneral?: string;
  /** (b) 34 CFR §300.320(a)(6)(ii)(B) — why the alternate is appropriate. */
  reasonAlternateAppropriate?: string;
  /** (c) ARD-and-LPAC joint documentation for EL students. */
  elJointDocumentation?: string;
  /** OBL-034 / TEA Model Form Section IX — per-content-area
   * accommodations detail. Applies whenever participation is recorded
   * (general or alternate); the Section IX table is a multi-row
   * artifact with one row per content area carrying the accommodations
   * the team will provide on that assessment. */
  accommodationsDetail?: string;
}

// Shape persisted under `ieps.metadata.alternateAssessment`. Per-area
// keys are the closed set above; unknown keys are dropped on the way in.
export interface AltAssessmentState {
  areas: Partial<Record<AltAssessmentContentAreaKey, AltAssessmentAreaEntry>>;
  updatedAt?: string;
  updatedBy?: string;
}

export function isAreaJustified(entry: AltAssessmentAreaEntry | undefined): boolean {
  if (!entry) return false;
  if (entry.participation !== "alternate") return true;
  return Boolean(
    entry.reasonNotGeneral?.trim() && entry.reasonAlternateAppropriate?.trim(),
  );
}

export function countAltAssessmentDecisions(
  state: AltAssessmentState | null | undefined,
): { recorded: number; alternate: number; unjustifiedAlternate: number } {
  if (!state) return { recorded: 0, alternate: 0, unjustifiedAlternate: 0 };
  let recorded = 0;
  let alternate = 0;
  let unjustifiedAlternate = 0;
  for (const area of ALT_ASSESSMENT_CONTENT_AREA_KEYS) {
    const entry = state.areas?.[area];
    if (!entry) continue;
    recorded += 1;
    if (entry.participation === "alternate") {
      alternate += 1;
      if (!isAreaJustified(entry)) unjustifiedAlternate += 1;
    }
  }
  return { recorded, alternate, unjustifiedAlternate };
}

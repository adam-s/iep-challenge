// OBL-026 — Texas Visual Impairment supplement. Per TEC §30.002(f) and
// the TEA IEP Development TA, the IEP for a VI student must address:
// (a) four required evaluations, (b) Expanded Core Curriculum (9 areas
// per AMB-004 reconciliation with the Model Form), (c) braille — which
// is *presumed* required unless the ARD documents otherwise based on a
// literacy-media evaluation, (d) contacts/services beyond school hours,
// (e) school/home collaboration, (f) IEP-team braille-benefits info.

export const VI_EVALUATIONS = [
  "ophthalmology_or_optometry_report",
  "functional_vision_evaluation",
  "learning_media_assessment",
  "orientation_and_mobility_evaluation",
] as const;
export type ViEvaluation = (typeof VI_EVALUATIONS)[number];
export const VI_EVALUATION_LABEL: Record<ViEvaluation, string> = {
  ophthalmology_or_optometry_report:
    "Licensed ophthalmology / optometry report",
  functional_vision_evaluation: "Functional vision evaluation (TVI or COMS)",
  learning_media_assessment: "Learning media assessment (TVI)",
  orientation_and_mobility_evaluation:
    "Orientation and mobility evaluation (COMS)",
};

/** Per AMB-004, the Model Form lists 9 ECC areas. */
export const VI_ECC_AREAS = [
  "compensatory_access",
  "social_interaction",
  "recreation_leisure",
  "use_of_assistive_technology",
  "orientation_mobility",
  "independent_living",
  "career_education",
  "sensory_efficiency",
  "self_determination",
] as const;
export type ViEccArea = (typeof VI_ECC_AREAS)[number];
export const VI_ECC_AREA_LABEL: Record<ViEccArea, string> = {
  compensatory_access: "Compensatory access (incl. braille)",
  social_interaction: "Social interaction",
  recreation_leisure: "Recreation and leisure",
  use_of_assistive_technology: "Use of assistive technology",
  orientation_mobility: "Orientation and mobility",
  independent_living: "Independent living skills",
  career_education: "Career education",
  sensory_efficiency: "Sensory efficiency",
  self_determination: "Self-determination",
};

export type BrailleStatus = "required" | "exempted_by_ard";

export type ViSupplement = {
  evaluationsCompleted: Record<ViEvaluation, boolean>;
  brailleStatus: BrailleStatus;
  /** Required when brailleStatus === "exempted_by_ard". */
  brailleExemptionRationale?: string;
  /** Reference to the literacy-media-evaluation record that backs the exemption. */
  brailleExemptionEvidenceRef?: string;
  eccAreasAddressed: Record<ViEccArea, boolean>;
  recordedAt: string;
  recordedByPersonId?: string;
};

export type ViSupplementValidation = {
  ok: boolean;
  /** Evaluations that haven't been recorded as completed. */
  missingEvaluations: ViEvaluation[];
  /** ECC areas not yet addressed. */
  missingEccAreas: ViEccArea[];
  /** True when brailleStatus is "exempted_by_ard" but rationale/evidence isn't set. */
  brailleExemptionIncomplete: boolean;
};

export function validateViSupplement(
  s: ViSupplement | null | undefined,
): ViSupplementValidation {
  const missingEvaluations = VI_EVALUATIONS.filter(
    (e) => !s?.evaluationsCompleted?.[e],
  );
  const missingEccAreas = VI_ECC_AREAS.filter(
    (a) => !s?.eccAreasAddressed?.[a],
  );
  const brailleExemptionIncomplete =
    s?.brailleStatus === "exempted_by_ard" &&
    (!s.brailleExemptionRationale?.trim() ||
      !s.brailleExemptionEvidenceRef?.trim());
  const ok =
    !!s &&
    missingEvaluations.length === 0 &&
    missingEccAreas.length === 0 &&
    !brailleExemptionIncomplete;
  return { ok, missingEvaluations, missingEccAreas, brailleExemptionIncomplete };
}

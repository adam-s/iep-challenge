// OBL-032 — Supplemental Accelerated Instruction (HB 4545) after a
// STAAR/EOC failure. Per TEC §28.0211(a-1), (a-4), (f-1), (i) and
// 19 TAC §104.1001(f)(5), the ARD committee (serving as the Accelerated
// Learning Committee for SPED students) develops + documents an SAI
// plan when a student in grades 3–8 fails STAAR (math or reading) or
// fails a STAAR end-of-course (EOC) assessment.
//
// Nine requirements per the TEA Model IEP Form Section XXVI; this
// module encodes the structured fields the team must record + the
// minimum-hours rule that drives the readiness gate.

export type SAIAssessment = "staar_math" | "staar_reading" | "staar_eoc";

export interface SAIAssessmentDescriptor {
  key: SAIAssessment;
  label: string;
  /** Whether grade-level applies (STAAR 3–8) or course label applies (EOC). */
  needsGradeLevel: boolean;
}

export const SAI_ASSESSMENTS: ReadonlyArray<SAIAssessmentDescriptor> = [
  { key: "staar_math", label: "STAAR Math (gr 3–8)", needsGradeLevel: true },
  { key: "staar_reading", label: "STAAR Reading (gr 3–8)", needsGradeLevel: true },
  { key: "staar_eoc", label: "STAAR End-of-Course (EOC)", needsGradeLevel: false },
];

export type SAIModality = "one_on_one" | "small_group";

export const SAI_MODALITIES: ReadonlyArray<{
  key: SAIModality;
  label: string;
  /** Max students per group per TEC §28.0211. */
  maxStudents: number;
}> = [
  { key: "one_on_one", label: "1-on-1", maxStudents: 1 },
  { key: "small_group", label: "Small group (≤3)", maxStudents: 3 },
];

export const SAI_MINIMUM_TOTAL_HOURS = 30;

export interface SAIPlanState {
  /** Which assessment the student failed (triggers the obligation). */
  assessment?: SAIAssessment;
  /** Grade level when applicable (3–8 for STAAR math/reading). */
  gradeLevel?: number;
  /** Subject area (e.g., "math", "reading", or EOC course like "Algebra I"). */
  subjectArea?: string;
  modality?: SAIModality;
  /** Total scheduled instruction hours. Must be ≥ SAI_MINIMUM_TOTAL_HOURS. */
  totalHoursPlanned?: number;
  /** Plain-language schedule (e.g., "Tu/Th 7:30–8:00 AM during 1st-period
   * tutorial — does not displace foundation/enrichment/recess"). */
  scheduleSummary?: string;
  /** Instructor name + training/credentials per TEC §28.0211(i). */
  instructor?: string;
  instructorTraining?: string;
  /** Instructional materials (must be designed for supplemental
   * instruction per TEC §28.0211(a-1)). */
  materials?: string;
  /** ISO date the SAI plan was delivered to the parent/guardian. */
  parentCopyDeliveredAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface SAIPlanGapReason {
  code: string;
  label: string;
}

// Returns the list of remaining gaps; an empty array means the plan
// satisfies the nine HB 4545 requirements at the structural level.
// (Quality of instruction is out-of-scope for the gate — the team's
// content is the artifact.)
export function listSaiPlanGaps(
  state: SAIPlanState | null | undefined,
): SAIPlanGapReason[] {
  const gaps: SAIPlanGapReason[] = [];
  if (!state) {
    return [
      { code: "no_plan", label: "No SAI plan recorded yet." },
    ];
  }
  if (!state.assessment) {
    gaps.push({
      code: "assessment_missing",
      label: "Triggering assessment is not selected.",
    });
  }
  if (!state.subjectArea?.trim()) {
    gaps.push({
      code: "subject_missing",
      label: "Subject area is not recorded.",
    });
  }
  if (!state.modality) {
    gaps.push({
      code: "modality_missing",
      label: "Modality (1-on-1 or small group ≤3) is not chosen.",
    });
  }
  if (typeof state.totalHoursPlanned !== "number" || state.totalHoursPlanned <= 0) {
    gaps.push({
      code: "hours_missing",
      label: `Total planned hours not set (must be ≥ ${SAI_MINIMUM_TOTAL_HOURS}).`,
    });
  } else if (state.totalHoursPlanned < SAI_MINIMUM_TOTAL_HOURS) {
    gaps.push({
      code: "hours_below_floor",
      label: `Planned hours (${state.totalHoursPlanned}) below the ${SAI_MINIMUM_TOTAL_HOURS}-hour HB 4545 floor.`,
    });
  }
  if (!state.scheduleSummary?.trim()) {
    gaps.push({
      code: "schedule_missing",
      label:
        "Schedule summary missing — must show SAI does not displace foundation, enrichment, or recess.",
    });
  }
  if (!state.instructor?.trim()) {
    gaps.push({
      code: "instructor_missing",
      label: "Instructor is not named.",
    });
  }
  if (!state.instructorTraining?.trim()) {
    gaps.push({
      code: "instructor_training_missing",
      label: "Instructor training/credentials not documented (TEC §28.0211(i)).",
    });
  }
  if (!state.materials?.trim()) {
    gaps.push({
      code: "materials_missing",
      label: "Supplemental instructional materials not named.",
    });
  }
  if (!state.parentCopyDeliveredAt) {
    gaps.push({
      code: "parent_copy_missing",
      label:
        "Parent copy of the SAI plan not yet delivered (required by TEC §28.0211(f-1)).",
    });
  }
  return gaps;
}

export function isSaiPlanReady(
  state: SAIPlanState | null | undefined,
): boolean {
  return listSaiPlanGaps(state).length === 0;
}

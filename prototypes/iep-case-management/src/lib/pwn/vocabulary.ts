/**
 * Common entries for the two free-text array fields on a PWN:
 *   - §300.503(b)(3) evaluation basis — what evaluations/records/reports we relied on
 *   - §300.503(b)(6) options considered — what other paths we weighed and why we rejected each
 *
 * These are picks the case manager can drop in to fill out a draft fast.
 * They're not exhaustive; the free-text rows remain so anything custom still works.
 */

export interface EvaluationBasisPick {
  kind: string;
  label: string;
  exampleReference: string;
}

export const EVALUATION_BASIS_PICKS: EvaluationBasisPick[] = [
  {
    kind: "fie_report",
    label: "Full Individual Evaluation (FIE) report",
    exampleReference: "FIE dated [date]",
  },
  {
    kind: "reevaluation_report",
    label: "Triennial reevaluation report",
    exampleReference: "Reevaluation dated [date]",
  },
  {
    kind: "progress_report",
    label: "Quarterly progress report",
    exampleReference: "Q[1/2/3/4] [year] progress report",
  },
  {
    kind: "teacher_input",
    label: "Teacher observations",
    exampleReference: "Classroom observations, [semester] [year]",
  },
  {
    kind: "related_service_provider_input",
    label: "Related-service provider input",
    exampleReference: "Provider notes, [date range]",
  },
  {
    kind: "parent_input",
    label: "Parent input",
    exampleReference: "Parent statement at conference, [date]",
  },
  {
    kind: "fba",
    label: "Functional Behavior Assessment (FBA)",
    exampleReference: "FBA dated [date]",
  },
  {
    kind: "speech_evaluation",
    label: "Speech / language evaluation",
    exampleReference: "SLP evaluation dated [date]",
  },
  {
    kind: "ot_evaluation",
    label: "Occupational therapy evaluation",
    exampleReference: "OT evaluation dated [date]",
  },
  {
    kind: "medical_record",
    label: "Medical record",
    exampleReference: "Provider note from [date]",
  },
  {
    kind: "state_assessment",
    label: "State assessment",
    exampleReference: "STAAR result, [grade] [year]",
  },
  {
    kind: "iep_progress_data",
    label: "Goal-measurement data",
    exampleReference: "Goal measurements, [date range]",
  },
];

export interface OptionConsideredPick {
  option: string;
  reasonRejected: string;
}

export const OPTIONS_CONSIDERED_PICKS: OptionConsideredPick[] = [
  {
    option: "Continue the current IEP without changes",
    reasonRejected:
      "Current data shows the student is not making expected progress on existing goals; an unchanged plan would extend the gap.",
  },
  {
    option: "Maintain current placement",
    reasonRejected:
      "Current placement does not provide the least restrictive environment in which the student can make appropriate progress.",
  },
  {
    option: "Increase service minutes in current setting",
    reasonRejected:
      "Increased minutes alone are unlikely to close the progress gap without a corresponding adjustment to instructional approach.",
  },
  {
    option: "Defer decision to next scheduled ARD",
    reasonRejected:
      "Postponement would delay needed support; the team determined the change cannot wait.",
  },
  {
    option: "Decline to evaluate at this time",
    reasonRejected:
      "Existing data is insufficient to rule out a disability; an evaluation is needed for an informed eligibility decision.",
  },
  {
    option: "Waive the annual review",
    reasonRejected:
      "Annual review is required by 34 CFR §300.324(b)(1); the team cannot waive it.",
  },
  {
    option: "Provide services in general-education setting only",
    reasonRejected:
      "Student requires direct, specialized instruction that cannot be delivered in the general-education setting alone.",
  },
];

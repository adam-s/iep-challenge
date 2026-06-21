// Shapes derived from iep-assessment API responses. Re-derived here rather
// than imported so the mobile app and the server can evolve independently.
//
// SOURCE: prototypes/iep-assessment/src/lib/measurement.ts as of 2026-05-10
// When desktop changes the discriminated union or the metadata schema, copy
// the change here within one sprint and update the SOURCE date above.

export const PROMPT_LEVELS = [
  "independent",
  "verbal",
  "gestural",
  "model",
  "partial_physical",
  "full_physical",
] as const;
export type PromptLevel = (typeof PROMPT_LEVELS)[number];

export const MEASUREMENT_TYPES = [
  "trial",
  "percent",
  "frequency",
  "duration",
  "rate",
  "rubric",
  "interval",
] as const;
export type MeasurementType = (typeof MEASUREMENT_TYPES)[number];

export type IntervalMethod = "MTS" | "WI" | "PI";

export type GoalDomain =
  | "academic"
  | "behavior"
  | "communication"
  | "motor"
  | "sel"
  | "adaptive"
  | "transition";

// Texas grade-level vocabulary. SOURCE: prototypes/iep-assessment/src/components/
// dashboard/grade-picker.tsx as of 2026-05-10.
export const GRADE_OPTIONS = [
  { value: "PK", label: "Pre-K" },
  { value: "K", label: "Kindergarten" },
  { value: "1", label: "Grade 1" },
  { value: "2", label: "Grade 2" },
  { value: "3", label: "Grade 3" },
  { value: "4", label: "Grade 4" },
  { value: "5", label: "Grade 5" },
  { value: "6", label: "Grade 6" },
  { value: "7", label: "Grade 7" },
  { value: "8", label: "Grade 8" },
  { value: "9", label: "Grade 9" },
  { value: "10", label: "Grade 10" },
  { value: "11", label: "Grade 11" },
  { value: "12", label: "Grade 12" },
  { value: "transition", label: "Transition (18–22)" },
] as const;

// Texas's 14 verbatim eligibility-condition labels. SOURCE: prototypes/iep-assessment/
// src/db/schema/enums.ts as of 2026-05-10.
export const ELIGIBILITY_VALUES = [
  "autism",
  "deaf_blindness",
  "deaf_or_hard_of_hearing",
  "emotional_disability",
  "intellectual_disability",
  "multiple_disabilities",
  "orthopedic_impairment",
  "other_health_impairment",
  "specific_learning_disability",
  "speech_impairment",
  "traumatic_brain_injury",
  "visual_impairment",
  "developmental_delay",
  "noncategorical_early_childhood",
] as const;
export type EligibilityValue = (typeof ELIGIBILITY_VALUES)[number];

// Returned by GET /api/interactions?studentId=… — newest first, capped at 50.
// SOURCE: prototypes/iep-assessment/src/db/schema/interactions.ts as of 2026-05-10.
export type Interaction = {
  id: string;
  studentId: string;
  goalId: string;
  capturedAt: string;
  durationMinutes: number | null;
  setting: string | null;
  groupSize: number;
  promptLevel: PromptLevel;
  resultValue: string | null;
  resultTrialsCorrect: number | null;
  resultTrialsTotal: number | null;
  notes: string | null;
  metadata: Record<string, unknown>;
};

// Returned by GET /api/students (CaseloadRow).
export type CaseloadStudent = {
  id: string;
  legalName: string;
  preferredName: string | null;
  gradeLevel: string | null;
  eligibilityCategories: string[];
  isEmergentBilingual: boolean;
  activeGoalCount: number;
  lastLoggedAt: string | null;
  trend7: "up" | "flat" | "down";
  recent7Count: number;
  prior7Count: number;
};

// Returned by GET /api/students/:id (raw students row).
export type Student = {
  id: string;
  legalName: string;
  preferredName: string | null;
  gradeLevel: string | null;
  eligibilityCategories: EligibilityValue[];
  isEmergentBilingual: boolean;
  dob: string | null;
};

// Returned by GET /api/students/:id/goals.
export type Goal = {
  id: string;
  tenantId: string;
  domain: GoalDomain;
  statement: string;
  baseline: string | null;
  target: string | null;
  measurementType: MeasurementType;
  criterionValue: string | null; // numeric — drizzle serializes as string
  criterionUnit: string | null;
  reportingCadence: string | null;
};

// Returned by GET /api/students/:id/progress.
export type GoalProgress = {
  goalId: string;
  statement: string;
  measurementType: MeasurementType;
  weeks: { bucket: string; value: number }[];
};

// Returned by GET /api/students/:id/supports.
export type Support = {
  id: string;
  supportType: string;
  description: string;
  settingScope: string | null;
  frequency: string | null;
  conditions: string | null;
};

// Polymorphic result shape — must match the discriminated union on the
// iep-assessment side. The /api/interactions POST will reject anything
// where result.kind !== goal.measurementType.
export type MeasurementResult =
  | { kind: "trial"; trialsCorrect: number; trialsTotal: number }
  | { kind: "percent"; trialsCorrect: number; trialsTotal: number }
  | { kind: "frequency"; count: number }
  | { kind: "duration"; seconds: number }
  | { kind: "rate"; count: number; minutes: number }
  | { kind: "rubric"; level: number; max?: number }
  | { kind: "interval"; method: IntervalMethod; observed: number; total: number };

// Typed metadata sidecar — server stores as jsonb. Lossless capture for the
// per-cell interval grid (Texas data-collection-interval-recording.pdf), ABC
// fields for behavior interactions, and the hypothesized behavior function.
// Anything outside these keys lives in `extra` and is opaque to the server.
export type IntervalCell = { index: number; observed: boolean };

export type IntervalRecording = {
  method: IntervalMethod;
  intervalCount: number; // typically 10 per Texas's printed form
  observationLengthMin: number;
  cells: IntervalCell[]; // length must equal intervalCount
};

// Texas A-B-C form fields. Effect is load-bearing for FBA — keep required.
export type AbcRecord = {
  antecedent: string;
  behavior: string;
  consequence: string;
  effect: string;
};

export type InteractionMetadata = {
  intervalRecording?: IntervalRecording;
  abc?: AbcRecord;
  behaviorFunction?: string;
  extra?: Record<string, unknown>;
};

export type SaveInteractionInput = {
  studentId: string;
  goalId: string;
  promptLevel: PromptLevel;
  result: MeasurementResult;
  setting?: string;
  groupSize?: number;
  notes?: string;
  durationMinutes?: number;
  metadata?: InteractionMetadata;
};

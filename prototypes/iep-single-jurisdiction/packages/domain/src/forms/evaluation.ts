import { z } from "zod";
import {
  EVALUATION_STATE_ORDER,
  REED_DECISIONS,
} from "../evaluations";

export const EVALUATION_TYPES = [
  "initial_fie",
  "reevaluation",
  "section_504_evaluation",
] as const;

export const ASSESSMENT_KINDS = [
  "psychological",
  "academic",
  "speech_language",
  "occupational_therapy",
  "physical_therapy",
  "behavioral",
  "medical",
  "vision",
  "hearing",
  "adaptive_behavior",
  "transition",
  "other",
] as const;

export const evaluationCreateSchema = z.object({
  studentId: z.string().uuid(),
  evaluationType: z.enum(EVALUATION_TYPES),
  consentReceivedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD")
    .optional(),
});

export const evaluationTransitionSchema = z.object({
  evaluationId: z.string().uuid(),
  to: z.enum(EVALUATION_STATE_ORDER),
  reportDueAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  eligibilityOutcome: z.string().max(2000).optional(),
});

export const evaluationReedUpsertSchema = z.object({
  evaluationId: z.string().uuid(),
  conductedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  parentInformedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  rationale: z.string().max(4000).optional(),
  attendeesJson: z.string().max(8000),
  areasJson: z.string().max(8000),
});

export const evaluationAddAssessmentSchema = z.object({
  evaluationId: z.string().uuid(),
  kind: z.enum(ASSESSMENT_KINDS),
  instrument: z
    .string()
    .max(200)
    .transform((s) => s.trim())
    .refine((s) => s.length > 0, "instrument is required"),
  conductedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export type EvaluationCreateInput = z.infer<typeof evaluationCreateSchema>;
export type EvaluationTransitionInput = z.infer<typeof evaluationTransitionSchema>;
export type EvaluationReedUpsertInput = z.infer<typeof evaluationReedUpsertSchema>;
export type EvaluationAddAssessmentInput = z.infer<typeof evaluationAddAssessmentSchema>;

// REED decisions re-exported for callers parsing the areasJson nested
// payload at the action boundary.
export { REED_DECISIONS };

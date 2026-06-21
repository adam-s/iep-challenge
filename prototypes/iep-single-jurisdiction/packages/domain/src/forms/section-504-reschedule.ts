import { z } from "zod";

// §504 plan periodic-review completions.
//
// Reevaluation completion (OBL-065, §104.35(d)) — the committee
// determined whether the plan should continue, change, or end. Recording
// the event rolls `nextReevaluationDueAt` forward by cadenceYears (3 by
// district convention; configurable per district).
//
// Annual review completion (OBL-067, district practice) — the team
// affirmed the plan still fits. Recording the event rolls
// `nextAnnualReviewAt` forward 365 calendar days.

export const section504ReevaluationCompletedSchema = z.object({
  planId: z.string().uuid(),
  completedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Completion date required."),
  cadenceYears: z.coerce.number().int().min(1).max(5).default(3),
  notes: z.string().trim().max(2000).optional(),
});

export const section504AnnualReviewCompletedSchema = z.object({
  planId: z.string().uuid(),
  completedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Completion date required."),
  notes: z.string().trim().max(2000).optional(),
});

export type Section504ReevaluationCompletedInput = z.infer<
  typeof section504ReevaluationCompletedSchema
>;
export type Section504AnnualReviewCompletedInput = z.infer<
  typeof section504AnnualReviewCompletedSchema
>;

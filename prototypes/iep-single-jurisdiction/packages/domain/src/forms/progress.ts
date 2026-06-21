import { z } from "zod";

export const PROMPT_LEVELS = [
  "independent",
  "verbal",
  "gestural",
  "model",
  "partial_physical",
  "full_physical",
] as const;

export const progressLogInteractionSchema = z.object({
  iepVersionId: z.string().uuid(),
  goalId: z.string().uuid(),
  promptLevel: z.enum(PROMPT_LEVELS),
  resultValue: z.coerce.number().min(0).max(1000).optional(),
  durationMinutes: z.coerce.number().int().positive().max(600).optional(),
  setting: z
    .string()
    .max(200)
    .transform((s) => s.trim())
    .optional(),
  notes: z
    .string()
    .max(2000)
    .transform((s) => s.trim())
    .optional(),
});

export const progressFlagGoalSchema = z.object({
  iepVersionId: z.string().uuid(),
  goalId: z.string().uuid(),
  reason: z
    .string()
    .max(500)
    .transform((s) => s.trim())
    .optional(),
  clear: z.string().optional(),
});

export type ProgressLogInteractionInput = z.infer<typeof progressLogInteractionSchema>;
export type ProgressFlagGoalInput = z.infer<typeof progressFlagGoalSchema>;

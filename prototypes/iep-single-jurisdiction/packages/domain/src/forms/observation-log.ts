import { z } from "zod";

// Teacher behavior-observation log entry. Append-only — no edit/delete.

export const observationLogSchema = z.object({
  studentId: z.string().uuid(),
  occurredAt: z.string().min(1),
  antecedent: z.string().min(3).max(2000),
  behavior: z.string().min(3).max(2000),
  consequence: z.string().min(3).max(2000),
  durationSeconds: z.coerce.number().int().positive().optional(),
  intensity: z.coerce.number().int().min(1).max(5).optional(),
});

export type ObservationLogInput = z.infer<typeof observationLogSchema>;

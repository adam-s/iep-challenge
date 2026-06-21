import { z } from "zod";

// Records-access request per 34 CFR §300.613 (OBL-047). Guardian-side.

export const recordsRequestSchema = z.object({
  studentId: z.string().uuid(),
  scope: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length > 0, "Scope is required."),
  description: z
    .string()
    .transform((s) => s.trim())
    .optional(),
});

export type RecordsRequestInput = z.infer<typeof recordsRequestSchema>;

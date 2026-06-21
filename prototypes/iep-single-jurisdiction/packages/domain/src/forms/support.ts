import { z } from "zod";

export const SUPPORT_TYPES = [
  "accommodation",
  "supplementary_aid",
  "modification",
  "support_for_school_personnel",
  "assistive_technology",
] as const;

const trimmedNullable = (max: number) =>
  z
    .string()
    .max(max)
    .transform((s) => s.trim())
    .pipe(z.string())
    .nullable()
    .optional();

export const supportFieldsSchema = z.object({
  supportType: z.enum(SUPPORT_TYPES),
  description: z
    .string()
    .max(2000)
    .refine((s) => s.trim().length > 0, "description is required"),
  settingScope: trimmedNullable(500),
  frequency: trimmedNullable(200),
  conditions: trimmedNullable(1000),
});

export const supportCreateSchema = supportFieldsSchema.extend({
  iepVersionId: z.string().uuid(),
});

export const supportUpdateSchema = supportFieldsSchema.extend({
  iepVersionId: z.string().uuid(),
  supportId: z.string().uuid(),
});

export const supportDeleteSchema = z.object({
  iepVersionId: z.string().uuid(),
  supportId: z.string().uuid(),
});

export type SupportCreateInput = z.infer<typeof supportCreateSchema>;
export type SupportUpdateInput = z.infer<typeof supportUpdateSchema>;
export type SupportDeleteInput = z.infer<typeof supportDeleteSchema>;

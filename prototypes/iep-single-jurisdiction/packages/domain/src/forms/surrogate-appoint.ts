import { z } from "zod";
import { SURROGATE_TRIGGERS } from "../surrogate";

// §300.519 surrogate-parent appointment form. The single "full name"
// field is split into given/family at mutation time per the prototype's
// admin-form decision.

const NameSchema = z
  .string()
  .transform((s) => s.trim())
  .refine((s) => s.length >= 2, "Appointee name required (2+ characters).");

const EmailSchema = z
  .string()
  .optional()
  .transform((s) => (s && s.trim().length > 0 ? s.trim() : undefined))
  .refine(
    (s) => s === undefined || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s),
    "Invalid email.",
  );

export const surrogateAppointSchema = z.object({
  studentId: z.string().uuid(),
  trigger: z.enum(SURROGATE_TRIGGERS),
  appointeeName: NameSchema,
  appointeeEmail: EmailSchema,
  effectiveDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD")
    .optional(),
  notes: z
    .string()
    .max(2000)
    .optional()
    .transform((s) => (s && s.trim().length > 0 ? s.trim() : undefined)),
});

export type SurrogateAppointInput = z.infer<typeof surrogateAppointSchema>;

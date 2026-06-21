import { z } from "zod";
import { DISCIPLINE_REASONS, IAES_SPECIAL_CIRCUMSTANCES } from "../discipline";

const ISO_DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");

function isNotFutureDate(s: string): boolean {
  const today = new Date();
  const cutoff = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 1),
  );
  return new Date(`${s}T00:00:00Z`) <= cutoff;
}

function isNotFutureDateTime(s: string): boolean {
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return false;
  const slack = 24 * 60 * 60 * 1000;
  return d.getTime() <= Date.now() + slack;
}

export const disciplineCreateIncidentSchema = z.object({
  studentId: z.string().uuid(),
  incidentDate: ISO_DATE.refine(isNotFutureDate, "incident date can't be in the future"),
  durationSchoolDays: z.coerce.number().int().min(1).max(45),
  reason: z.enum(DISCIPLINE_REASONS),
  reasonDescription: z.string().max(2000).optional(),
  similarBehaviorFlag: z.coerce.boolean().optional(),
  similarCircumstancesFlag: z.coerce.boolean().optional(),
});

export const disciplineSignManifestationSchema = z.object({
  manifestationId: z.string().uuid(),
  outcome: z.enum(["yes_manifestation", "no_manifestation"]),
  rationale: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length >= 20, "Rationale must be at least 20 characters."),
  fbaConducted: z.coerce.boolean().optional(),
  bipReviewed: z.coerce.boolean().optional(),
});

export const disciplineReturnManifestationSchema = z.object({
  manifestationId: z.string().uuid(),
  note: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length >= 8, "Return note must be at least 8 characters."),
});

export const disciplineCreateIaesSchema = z.object({
  studentId: z.string().uuid(),
  specialCircumstance: z.enum(IAES_SPECIAL_CIRCUMSTANCES),
  startDate: ISO_DATE.refine(isNotFutureDate, "start date can't be in the future"),
});

export const disciplineCloseIaesSchema = z.object({
  iaesId: z.string().uuid(),
  actualEndDate: ISO_DATE.refine(
    isNotFutureDate,
    "actual end date can't be in the future",
  ),
});

export const disciplineCreateRestraintSchema = z.object({
  studentId: z.string().uuid(),
  occurredAt: z
    .string()
    .min(1)
    .refine(isNotFutureDateTime, "occurred-at must be a valid past timestamp"),
  description: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length >= 8, "Description must be at least 8 characters."),
  parentNotifiedAt: z
    .string()
    .optional()
    .transform((s) => (s && s.length > 0 ? s : undefined))
    .refine(
      (s) => s === undefined || isNotFutureDateTime(s),
      "parent-notified-at can't be in the future",
    ),
});

export const disciplineDocumentRestraintSchema = z.object({
  restraintId: z.string().uuid(),
  parentNotifiedAt: z
    .string()
    .optional()
    .transform((s) => (s && s.length > 0 ? s : undefined))
    .refine(
      (s) => s === undefined || isNotFutureDateTime(s),
      "parent-notified-at can't be in the future",
    ),
});

export type DisciplineCreateIncidentInput = z.infer<typeof disciplineCreateIncidentSchema>;
export type DisciplineSignManifestationInput = z.infer<typeof disciplineSignManifestationSchema>;
export type DisciplineReturnManifestationInput = z.infer<typeof disciplineReturnManifestationSchema>;
export type DisciplineCreateIaesInput = z.infer<typeof disciplineCreateIaesSchema>;
export type DisciplineCloseIaesInput = z.infer<typeof disciplineCloseIaesSchema>;
export type DisciplineCreateRestraintInput = z.infer<typeof disciplineCreateRestraintSchema>;
export type DisciplineDocumentRestraintInput = z.infer<typeof disciplineDocumentRestraintSchema>;

import { z } from "zod";

export const progressReportEntryStatus = z.enum([
  "met",
  "continued",
  "modified",
  "discontinued",
]);

export const progressReportEnsureDraftSchema = z.object({
  iepVersionId: z.string().uuid(),
});

export const progressReportSaveEntrySchema = z.object({
  iepVersionId: z.string().uuid(),
  reportId: z.string().uuid(),
  goalId: z.string().uuid(),
  status: progressReportEntryStatus,
  narrative: z
    .string()
    .transform((s) => s.trim())
    .nullable()
    .optional(),
});

export const progressReportUpdateNarrativeSchema = z.object({
  iepVersionId: z.string().uuid(),
  reportId: z.string().uuid(),
  narrative: z.string().transform((s) => s.trim()),
});

export const progressReportFinalizeSchema = z.object({
  iepVersionId: z.string().uuid(),
  reportId: z.string().uuid(),
  deliver: z.coerce.boolean().optional(),
});

export type ProgressReportEnsureDraftInput = z.infer<typeof progressReportEnsureDraftSchema>;
export type ProgressReportSaveEntryInput = z.infer<typeof progressReportSaveEntrySchema>;
export type ProgressReportUpdateNarrativeInput = z.infer<typeof progressReportUpdateNarrativeSchema>;
export type ProgressReportFinalizeInput = z.infer<typeof progressReportFinalizeSchema>;

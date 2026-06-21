import { z } from "zod";

/**
 * Report template + cell shapes. v0 templates seed into the
 * `report_templates` table on synth; the drag-and-drop builder
 * round-trips through here.
 *
 * `studentId` / `goalId` bindings can be either literal values
 * (`{ goalId: "abc-123" }`) or sentinel tokens that the print route
 * resolves at render time:
 *   - "@param" — fill from URL query string
 *   - "@goals" — fan out: render once per active goal of the student
 */

export const PAGE_SIZES = ["Letter", "A4", "Legal"] as const;
export const pageSizeSchema = z.enum(PAGE_SIZES);
export type PageSize = (typeof PAGE_SIZES)[number];

export const marginsSchema = z.object({
  top: z.number(),
  right: z.number(),
  bottom: z.number(),
  left: z.number(),
});
export type Margins = z.infer<typeof marginsSchema>;

export const dateRangeSchema = z.object({
  from: z.string().nullable(),
  to: z.string().nullable(),
});
export type DateRange = z.infer<typeof dateRangeSchema>;

const studentBinding = z.object({
  studentId: z.union([z.string(), z.literal("@param")]),
});
const goalBinding = z.object({
  goalId: z.union([z.string(), z.literal("@param"), z.literal("@goals")]),
  range: dateRangeSchema.optional(),
  limit: z.number().optional(),
});

export const reportCellSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("student-header"),
    id: z.string(),
    binding: studentBinding,
  }),
  z.object({
    kind: z.literal("goal-trajectory"),
    id: z.string(),
    binding: goalBinding,
  }),
  z.object({
    kind: z.literal("captures-table"),
    id: z.string(),
    binding: goalBinding,
  }),
  z.object({
    kind: z.literal("narrative-block"),
    id: z.string(),
    binding: z.object({ text: z.string() }),
  }),
  z.object({
    kind: z.literal("signature-line"),
    id: z.string(),
    binding: z.object({ role: z.string() }),
  }),
  z.object({
    kind: z.literal("page-break"),
    id: z.string(),
  }),
]);
export type ReportCell = z.infer<typeof reportCellSchema>;
export type ReportCellKind = ReportCell["kind"];

export const reportTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  pageSize: pageSizeSchema,
  marginsInches: marginsSchema,
  sections: z.array(reportCellSchema),
});
export type ReportTemplate = z.infer<typeof reportTemplateSchema>;

export type ReportParams = {
  studentId?: string;
  goalId?: string;
  rangeFrom?: string;
  rangeTo?: string;
};

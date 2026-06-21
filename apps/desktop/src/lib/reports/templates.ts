import { getReportTemplateRow } from "@/lib/db/queries";
import type { ReportTemplate } from "./types";

/**
 * Hardcoded seed templates — consumed by `synth.ts` on db wipe + by
 * a first-boot fallback when the DB hasn't been seeded yet. The
 * canonical store is the `report_templates` table; the print route
 * reads via `getReportTemplate` below.
 */

export const goalTrajectoryOnePager: ReportTemplate = {
  id: "goal-trajectory-one-pager",
  name: "Goal trajectory · one page",
  pageSize: "Letter",
  marginsInches: { top: 0.5, right: 0.6, bottom: 0.5, left: 0.6 },
  sections: [
    {
      kind: "student-header",
      id: "student-header",
      binding: { studentId: "@param" },
    },
    {
      kind: "goal-trajectory",
      id: "trajectory",
      binding: { goalId: "@param" },
    },
    {
      kind: "captures-table",
      id: "captures",
      binding: { goalId: "@param", limit: 24 },
    },
    {
      kind: "signature-line",
      id: "sig-teacher",
      binding: { role: "teacher" },
    },
  ],
};

/**
 * Multi-goal IEP progress report. Renders the trajectory + recent
 * captures for every active goal on the student, page-breaking
 * between goals. Parent + teacher signatures at the end. Used for
 * quarterly progress reporting (the common IEP reporting cadence).
 *
 * The dispatcher renders one "goal block" per goal — the print route
 * fans out by reading all active goals for the studentId param and
 * synthesising cells.
 */
export const iepProgressReport: ReportTemplate = {
  id: "iep-progress-report",
  name: "IEP progress report",
  pageSize: "Letter",
  marginsInches: { top: 0.5, right: 0.6, bottom: 0.5, left: 0.6 },
  sections: [
    {
      kind: "student-header",
      id: "student-header",
      binding: { studentId: "@param" },
    },
    // Multi-goal fan-out: the route resolves goals for the student
    // and synthesises one {trajectory, captures} pair per goal,
    // page-breaking between them.
    {
      kind: "goal-trajectory",
      id: "fanout-trajectory",
      binding: { goalId: "@goals" },
    },
    {
      kind: "signature-line",
      id: "sig-parent",
      binding: { role: "parent" },
    },
    {
      kind: "signature-line",
      id: "sig-teacher",
      binding: { role: "teacher" },
    },
  ],
};

/**
 * Parent-friendly summary. Single-page narrative density, plain
 * language, no captures table. Designed for share-home contexts;
 * clinical detail lives in `iepProgressReport`.
 */
export const parentSummaryReport: ReportTemplate = {
  id: "parent-summary",
  name: "Parent summary",
  pageSize: "Letter",
  marginsInches: { top: 0.6, right: 0.7, bottom: 0.6, left: 0.7 },
  sections: [
    {
      kind: "student-header",
      id: "student-header",
      binding: { studentId: "@param" },
    },
    {
      kind: "narrative-block",
      id: "intro",
      binding: {
        text:
          "This summary covers progress on each of the goals in your child's IEP for the reporting period above. The charts show how often we measured the goal and where the score landed each time. The dashed line marks the IEP target.",
      },
    },
    {
      kind: "goal-trajectory",
      id: "fanout-trajectory",
      binding: { goalId: "@goals" },
    },
    {
      kind: "signature-line",
      id: "sig-parent",
      binding: { role: "parent" },
    },
  ],
};

/**
 * Hardcoded seeds — keyed by id. Used by `synth.ts` to populate the
 * `report_templates` table on every wipe, and as a first-boot
 * fallback when the table is empty (just-installed app or never-run
 * synth).
 */
export const SEED_REPORT_TEMPLATES: ReportTemplate[] = [
  goalTrajectoryOnePager,
  iepProgressReport,
  parentSummaryReport,
];

export const SEED_TEMPLATES_BY_ID: Record<string, ReportTemplate> =
  Object.fromEntries(SEED_REPORT_TEMPLATES.map((t) => [t.id, t]));

/**
 * Canonical lookup: query the DB first; fall back to the seed
 * constants when the table is empty (e.g. on first boot before
 * synth has run).
 */
export function getReportTemplate(id: string): ReportTemplate | undefined {
  return getReportTemplateRow(id) ?? SEED_TEMPLATES_BY_ID[id];
}

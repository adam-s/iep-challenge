/**
 * @keystone/plugin-progress-common — periodic PROGRESS REPORTING on IEP goals
 * (§300.320(a)(3): progress is reported as often as report cards). The doc type
 * ("progress_report") with a schema'd body (P6 model), the author policy, and
 * the RECURRING clock contract — the first real consumer of P2's clocks-as-data:
 * activation arms period 1; SENDING period N satisfies its clock and arms
 * period N+1 (the chain is the recurrence; each cycle is its own clock row,
 * so history never mutates). Pure.
 */
import { z } from "zod";
import { all, any, edge, kindIn, policy, principalId, target, type Policy } from "@keystone/rights";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";

export const PROGRESS_PLUGIN_ID = "progress";
export const PROGRESS_DOC_TYPE = "progress_report";

/** drafted → sent ("sent" is POST-SHARE: the family reads what was shared). */
export const PROGRESS_STATES = ["drafted", "sent"] as const;
export type ProgressState = (typeof PROGRESS_STATES)[number];

// ── the recurring clock (P2 consumer) ─────────────────────────────────────────
/** The audit/deadline channel progress events ride (also the timeline channel). */
export const PROGRESS_CHANNEL = "progress";
/** clockId per period: `progress:<n>` — a new cycle is a NEW row (append-only clocks). */
export const progressClockId = (period: number): string => `progress:${String(period)}`;
/**
 * Reporting interval, days. ~ a marking period; the federal floor is "as often
 * as report cards" (§300.320(a)(3)) — a state/district config overlay tightens
 * this when the first state model lands (plan Q4).
 */
export const PROGRESS_INTERVAL_DAYS = 90;

/** The lapse notice armed with each period's clock (renders verbatim if it fires). */
export const PROGRESS_NOTICE = {
  title: "A progress update is due",
  detail: "The team shares progress on IEP goals at least once each marking period",
  visibility: "family",
} as const;

// ── the body (the P6 model) ───────────────────────────────────────────────────
export const PROGRESS_STATUS = ["on_track", "partial", "off_track"] as const;
export type ProgressStatus = (typeof PROGRESS_STATUS)[number];

export const PROGRESS_STATUS_LABELS: Record<ProgressStatus, string> = {
  on_track: "On track",
  partial: "Some progress — watch closely",
  off_track: "Not on track — the team should talk",
};

/** Section labels (also the print renderer's order). */
export const PROGRESS_SECTION_LABELS: Readonly<Record<string, string>> = {
  period: "Reporting period",
  narrative: "How it's going",
  goalProgress: "Progress on this year's goals",
};

export const ProgressProfile = z
  .object({
    period: z.string().max(80).optional(),
    narrative: z.string().max(4000).optional(),
    goalProgress: z.string().max(4000).optional(),
    status: z.enum(PROGRESS_STATUS).optional(),
  })
  .strict();
export type ProgressProfile = z.infer<typeof ProgressProfile>;

// ── policies ──────────────────────────────────────────────────────────────────
/** Author/send: the providers who hold the goals — case manager / sped teacher with a team edge (admin bypass). */
export const progressAuthorPolicy: Policy = policy(
  "progress.author",
  any(
    kindIn("administrator"),
    all(
      kindIn("case_manager", "special_ed_teacher", "related_service_provider"),
      any(
        edge(DirectoryPredicate.CASE_MANAGES, principalId, target("matterId")),
        edge(DirectoryPredicate.TEACHES, principalId, target("matterId")),
        edge(DirectoryPredicate.EVALUATES, principalId, target("matterId")),
      ),
    ),
  ),
);

// ── tRPC inputs ───────────────────────────────────────────────────────────────
export const CreateProgressReportInput = z.object({
  matterId: z.string().min(1),
  title: z.string().min(1).max(200),
});
export type CreateProgressReportInput = z.infer<typeof CreateProgressReportInput>;

export const UpdateProgressBodyInput = ProgressProfile.extend({ reportId: z.string().min(1) });
export type UpdateProgressBodyInput = z.infer<typeof UpdateProgressBodyInput>;

export const ProgressIdInput = z.object({ reportId: z.string().min(1) });
export type ProgressIdInput = z.infer<typeof ProgressIdInput>;

export const PROGRESS_TOPIC = "progress/changed";

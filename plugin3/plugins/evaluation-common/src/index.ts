/**
 * @keystone/plugin-evaluation-common — the §300.301–306 evaluation/REED pipeline
 * FLOW contract. proposed → (start_reed → reed_in_progress | skip_reed [initial
 * only]) → consent_pending → testing → report_ready → eligibility_handoff; with
 * a §300.305(d) "no additional data needed" branch and consent_refused/withdrawn
 * terminals. On handoff it spawns an eligibility workflow. Pure.
 */
import { z } from "zod";
import { all, kindIn, policy, type Policy } from "@keystone/rights";
import { matterAccessExpr } from "@keystone/plugin-matter-common";

export const EVALUATION_PLUGIN_ID = "evaluation";
export const EVALUATION_MACHINE_ID = "evaluation.evaluationFlow";
export const EVALUATION_WORKFLOW_TYPE = "evaluation";

/**
 * §300.301(c)(1): the initial evaluation must complete within 60 days of
 * receiving consent (the federal default; a state overlay may tighten — MA is
 * 30 SCHOOL days). Armed when consent-to-evaluate is granted; satisfied by the
 * report (or withdrawal); the lapse FLAGS the timeline.
 */
export const EVALUATION_REPORT_CLOCK = "report";
export const EVALUATION_REPORT_DAYS = 60;

export const EVALUATION_KINDS = ["initial", "reevaluation"] as const;
export type EvaluationKind = (typeof EVALUATION_KINDS)[number];

export const EVALUATION_STATES = [
  "proposed",
  "reed_in_progress",
  "consent_pending",
  "testing",
  "report_ready",
  "eligibility_handoff",
  "no_additional_data_needed",
  "consent_refused",
  "withdrawn",
] as const;
export type EvaluationState = (typeof EVALUATION_STATES)[number];

// ── policies (three role groups) ─────────────────────────────────────────────
const caseManagerOrAdmin = all(kindIn("case_manager", "administrator"), matterAccessExpr);
/** consent mirror + withdraw — the family/student or staff. */
const familyOrStaff = all(kindIn("family", "student", "case_manager", "administrator"), matterAccessExpr);
/** report submission — the evaluator (or staff). */
const evaluatorOrStaff = all(kindIn("evaluator", "case_manager", "administrator"), matterAccessExpr);

export const evaluationProposePolicy: Policy = policy("evaluation.propose", caseManagerOrAdmin);
export const evaluationStartReedPolicy: Policy = policy("evaluation.startReed", caseManagerOrAdmin);
export const evaluationSkipReedPolicy: Policy = policy("evaluation.skipReed", caseManagerOrAdmin);
export const evaluationCompleteReedPolicy: Policy = policy("evaluation.completeReed", caseManagerOrAdmin);
export const evaluationDetermineNoMoreDataPolicy: Policy = policy("evaluation.determineNoMoreData", caseManagerOrAdmin);
export const evaluationHandOffPolicy: Policy = policy("evaluation.handOffToEligibility", caseManagerOrAdmin);
export const evaluationConsentGrantedPolicy: Policy = policy("evaluation.consentGranted", familyOrStaff);
export const evaluationConsentRefusedPolicy: Policy = policy("evaluation.consentRefused", familyOrStaff);
export const evaluationWithdrawPolicy: Policy = policy("evaluation.withdraw", familyOrStaff);
export const evaluationSubmitReportPolicy: Policy = policy("evaluation.submitReport", evaluatorOrStaff);

export const EVALUATION_TOPIC = "evaluation/notices";

// ── tRPC inputs ──────────────────────────────────────────────────────────────
export const ProposeEvaluationInput = z.object({
  matterId: z.string().min(1),
  kind: z.enum(EVALUATION_KINDS),
  summary: z.string().min(1).max(2000),
});
export type ProposeEvaluationInput = z.infer<typeof ProposeEvaluationInput>;

export const EvaluationIdInput = z.object({ workflowId: z.string().min(1) });
export type EvaluationIdInput = z.infer<typeof EvaluationIdInput>;

/** List a matter's evaluations (for the timeline action surface). */
export const ListEvaluationsInput = z.object({ matterId: z.string().min(1) });
export type ListEvaluationsInput = z.infer<typeof ListEvaluationsInput>;

export const SkipReedInput = z.object({
  workflowId: z.string().min(1),
  consentWorkflowId: z.string().optional(),
});
export type SkipReedInput = z.infer<typeof SkipReedInput>;

export const CompleteReedInput = z.object({
  workflowId: z.string().min(1),
  note: z.string().max(2000).optional(),
  consentWorkflowId: z.string().optional(),
});
export type CompleteReedInput = z.infer<typeof CompleteReedInput>;

export const DetermineNoMoreDataInput = z.object({
  workflowId: z.string().min(1),
  note: z.string().max(2000).optional(),
});
export type DetermineNoMoreDataInput = z.infer<typeof DetermineNoMoreDataInput>;

export const SubmitReportInput = z.object({
  workflowId: z.string().min(1),
  summary: z.string().max(2000).optional(),
});
export type SubmitReportInput = z.infer<typeof SubmitReportInput>;

export const HandOffToEligibilityInput = z.object({
  workflowId: z.string().min(1),
  eligibilityWorkflowId: z.string().min(1),
});
export type HandOffToEligibilityInput = z.infer<typeof HandOffToEligibilityInput>;

export interface EvaluationView {
  readonly id: string;
  readonly matterId: string;
  readonly state: EvaluationState;
  readonly kind: EvaluationKind;
  readonly summary: string;
  readonly consentWorkflowId?: string;
  readonly handedOffEligibilityWorkflowId?: string;
}

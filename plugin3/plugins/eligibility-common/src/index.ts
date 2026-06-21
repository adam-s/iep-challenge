/**
 * @keystone/plugin-eligibility-common — the §300.306 eligibility-determination
 * FLOW contract. Staff OPEN an eligibility, CONVENE the team, then a
 * determination group decides ELIGIBLE (with an IDEA category) or NOT_ELIGIBLE.
 * Pure.
 */
import { z } from "zod";
import { all, kindIn, policy, type Policy } from "@keystone/rights";
import { matterAccessExpr } from "@keystone/plugin-matter-common";

export const ELIGIBILITY_PLUGIN_ID = "eligibility";
export const ELIGIBILITY_MACHINE_ID = "eligibility.eligibilityFlow";
export const ELIGIBILITY_WORKFLOW_TYPE = "eligibility";

/** The 14 IDEA disability categories (§300.8). */
export const DISABILITY_CATEGORIES = [
  "autism",
  "deaf_blindness",
  "deafness",
  "emotional_disturbance",
  "hearing_impairment",
  "intellectual_disability",
  "multiple_disabilities",
  "orthopedic_impairment",
  "other_health_impairment",
  "specific_learning_disability",
  "speech_or_language_impairment",
  "traumatic_brain_injury",
  "visual_impairment",
  "developmental_delay",
] as const;
export type DisabilityCategory = (typeof DISABILITY_CATEGORIES)[number];

/** eligibilityFlow states: pending → in_meeting → eligible | not_eligible; + withdrawn. */
export const ELIGIBILITY_STATES = ["pending", "in_meeting", "eligible", "not_eligible", "withdrawn"] as const;
export type EligibilityState = (typeof ELIGIBILITY_STATES)[number];

// ── policies ─────────────────────────────────────────────────────────────────
const caseManagerOrAdmin = all(kindIn("case_manager", "administrator"), matterAccessExpr);
/** The determination group — only these kinds may decide eligibility. */
const determinationGroup = all(kindIn("case_manager", "administrator", "evaluator"), matterAccessExpr);

export const eligibilityOpenPolicy: Policy = policy("eligibility.open", caseManagerOrAdmin);
export const eligibilityConvenePolicy: Policy = policy("eligibility.convene", caseManagerOrAdmin);
export const eligibilityWithdrawPolicy: Policy = policy("eligibility.withdraw", caseManagerOrAdmin);
export const eligibilityDetermineEligiblePolicy: Policy = policy("eligibility.determineEligible", determinationGroup);
export const eligibilityDetermineNotEligiblePolicy: Policy = policy(
  "eligibility.determineNotEligible",
  determinationGroup,
);

export const ELIGIBILITY_TOPIC = "eligibility/notices";

// ── tRPC inputs ──────────────────────────────────────────────────────────────
export const OpenEligibilityInput = z.object({
  matterId: z.string().min(1),
  evaluationWorkflowId: z.string().optional(),
});
export type OpenEligibilityInput = z.infer<typeof OpenEligibilityInput>;

export const EligibilityIdInput = z.object({ workflowId: z.string().min(1) });
export type EligibilityIdInput = z.infer<typeof EligibilityIdInput>;

export const DetermineEligibleInput = z.object({
  workflowId: z.string().min(1),
  category: z.enum(DISABILITY_CATEGORIES),
  basis: z.string().min(1).max(2000),
});
export type DetermineEligibleInput = z.infer<typeof DetermineEligibleInput>;

export const DetermineNotEligibleInput = z.object({
  workflowId: z.string().min(1),
  basis: z.string().min(1).max(2000),
});
export type DetermineNotEligibleInput = z.infer<typeof DetermineNotEligibleInput>;

export interface EligibilityView {
  readonly id: string;
  readonly matterId: string;
  readonly state: EligibilityState;
  readonly evaluationWorkflowId: string | undefined;
  readonly category: DisabilityCategory | undefined;
  readonly basis: string | undefined;
}

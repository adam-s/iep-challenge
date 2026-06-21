/**
 * @keystone/plugin-manifestation-common — the §300.530(e) manifestation-
 * determination (MDR) FLOW contract. Staff TRIGGER on a discipline event,
 * SCHEDULE + CONVENE the team, then a qualified team determines IS or NOT a
 * manifestation. The §300.530(e)(1) test has two prongs; an "is" determination
 * requires at least one prong true. Pure.
 */
import { z } from "zod";
import { all, kindIn, policy, type Policy } from "@keystone/rights";
import { matterAccessExpr } from "@keystone/plugin-matter-common";

export const MANIFESTATION_PLUGIN_ID = "manifestation";
export const MANIFESTATION_MACHINE_ID = "manifestation.manifestationFlow";
export const MANIFESTATION_WORKFLOW_TYPE = "manifestation";

export const DISCIPLINE_KINDS = [
  "suspension_over_10_days",
  "pattern_of_removals",
  "weapon_drugs_serious_injury",
  "other",
] as const;
export type DisciplineKind = (typeof DISCIPLINE_KINDS)[number];

/** states: triggered → scheduled → in_review → is_manifestation | not_manifestation; + withdrawn. */
export const MANIFESTATION_STATES = [
  "triggered",
  "scheduled",
  "in_review",
  "is_manifestation",
  "not_manifestation",
  "withdrawn",
] as const;
export type ManifestationState = (typeof MANIFESTATION_STATES)[number];

// ── policies ─────────────────────────────────────────────────────────────────
const caseManagerOrAdmin = all(kindIn("case_manager", "administrator"), matterAccessExpr);
/** The qualified MDR team — only these kinds may make the determination. */
const qualifiedTeam = all(
  kindIn("case_manager", "administrator", "evaluator", "special_ed_teacher"),
  matterAccessExpr,
);

export const manifestationTriggerPolicy: Policy = policy("manifestation.trigger", caseManagerOrAdmin);
export const manifestationScheduleMeetingPolicy: Policy = policy("manifestation.scheduleMeeting", caseManagerOrAdmin);
export const manifestationConvenePolicy: Policy = policy("manifestation.convene", caseManagerOrAdmin);
export const manifestationWithdrawPolicy: Policy = policy("manifestation.withdraw", caseManagerOrAdmin);
export const manifestationDetermineIsPolicy: Policy = policy("manifestation.determineIsManifestation", qualifiedTeam);
export const manifestationDetermineNotPolicy: Policy = policy("manifestation.determineNotManifestation", qualifiedTeam);

export const MANIFESTATION_TOPIC = "manifestation/notices";

/**
 * The §300.530(e)(1) completeness rule for an "IS a manifestation" determination:
 * at least one of the two prongs must be true (the conduct was caused by / had a
 * direct & substantial relationship to the disability, OR was the direct result
 * of a failure to implement the IEP). Enforced at the determine boundary.
 */
export function isManifestationProngsSatisfied(relatedness: boolean, implementationFailure: boolean): boolean {
  return relatedness || implementationFailure;
}

// ── tRPC inputs ──────────────────────────────────────────────────────────────
export const TriggerManifestationInput = z.object({
  matterId: z.string().min(1),
  disciplineKind: z.enum(DISCIPLINE_KINDS),
  incidentDate: z.string().min(1),
  summary: z.string().min(1).max(2000),
});
export type TriggerManifestationInput = z.infer<typeof TriggerManifestationInput>;

export const ManifestationIdInput = z.object({ workflowId: z.string().min(1) });
export type ManifestationIdInput = z.infer<typeof ManifestationIdInput>;

export const ScheduleMeetingInput = z.object({
  workflowId: z.string().min(1),
  scheduledFor: z.string().min(1),
});
export type ScheduleMeetingInput = z.infer<typeof ScheduleMeetingInput>;

export const DetermineIsInput = z.object({
  workflowId: z.string().min(1),
  relatednessIsManifestation: z.boolean(),
  implementationFailureCausedIt: z.boolean(),
  relatednessBasis: z.string().min(1).max(2000),
  implementationBasis: z.string().min(1).max(2000),
});
export type DetermineIsInput = z.infer<typeof DetermineIsInput>;

export const DetermineNotInput = z.object({
  workflowId: z.string().min(1),
  relatednessBasis: z.string().min(1).max(2000),
  implementationBasis: z.string().min(1).max(2000),
});
export type DetermineNotInput = z.infer<typeof DetermineNotInput>;

export interface ManifestationView {
  readonly id: string;
  readonly matterId: string;
  readonly state: ManifestationState;
  readonly disciplineKind: DisciplineKind;
  readonly summary: string;
  readonly relatednessIsManifestation: boolean | undefined;
  readonly implementationFailureCausedIt: boolean | undefined;
}

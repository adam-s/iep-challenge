/**
 * @keystone/plugin-consent-common — the §300.300 parent-consent FLOW contract.
 *
 * consent is the FLOW archetype: a workflow row whose lifecycle is a state
 * machine (no document). Staff REQUEST consent; the family/student GRANT, REFUSE,
 * or (post-grant) REVOKE it. The state vocabulary, the isomorphic policies, and
 * the zod inputs live here. Pure.
 */
import { z } from "zod";
import { all, kindIn, policy, type Policy } from "@keystone/rights";
import { matterAccessExpr } from "@keystone/plugin-matter-common";

export const CONSENT_PLUGIN_ID = "consent";
/** workflow.machineId for a consent workflow row (single source of truth). */
export const CONSENT_MACHINE_ID = "consent.consentFlow";
/** The WorkflowType these rows carry. */
export const CONSENT_WORKFLOW_TYPE = "consent";

/**
 * The §300.300 response clock (SERSD §2): if the consent request isn't answered
 * within this window, the lapse is FLAGGED on the Change timeline (no automatic
 * state change — promotion to a transition is a per-clock human decision).
 * 30 days is the MA manual's value; the state overlay carries variants later.
 */
export const CONSENT_RESPONSE_DAYS = 30;
export const CONSENT_RESPONSE_CLOCK = "response";

/** §300.300 consent purposes. */
export const CONSENT_PURPOSES = [
  "initial_evaluation",
  "reevaluation",
  "initial_placement",
  "release_of_records",
  "other",
] as const;
export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];

/** consentFlow reachable states: requested → granted → revoked; requested → refused. */
export const CONSENT_STATES = ["requested", "granted", "refused", "revoked"] as const;
export type ConsentState = (typeof CONSENT_STATES)[number];

// ── policies (role AND matter access) ────────────────────────────────────────

/** Staff request consent. */
export const consentRequestPolicy: Policy = policy(
  "consent.request",
  all(kindIn("case_manager", "administrator"), matterAccessExpr),
);
/** The family/student respond (grant / refuse / revoke). */
const responder = all(kindIn("family", "student"), matterAccessExpr);
export const consentGrantPolicy: Policy = policy("consent.grant", responder);
export const consentRefusePolicy: Policy = policy("consent.refuse", responder);
export const consentRevokePolicy: Policy = policy("consent.revoke", responder);

/** The realtime topic a consent lifecycle change publishes to (signal-only). */
export const CONSENT_TOPIC = "consent/notices";

// ── tRPC inputs ──────────────────────────────────────────────────────────────

export const RequestConsentInput = z.object({
  matterId: z.string().min(1),
  purpose: z.enum(CONSENT_PURPOSES),
  summary: z.string().min(1).max(2000),
});
export type RequestConsentInput = z.infer<typeof RequestConsentInput>;

/** grant / refuse / revoke all take just the consent workflow id. */
export const ConsentIdInput = z.object({ workflowId: z.string().min(1) });
export type ConsentIdInput = z.infer<typeof ConsentIdInput>;

/** List every consent workflow on a matter (the student's consent history). */
export const ListConsentsInput = z.object({ matterId: z.string().min(1) });
export type ListConsentsInput = z.infer<typeof ListConsentsInput>;

/** The view DTO returned by getConsent / after a mutation. */
export interface ConsentView {
  readonly id: string;
  readonly matterId: string;
  readonly state: ConsentState;
  readonly purpose: ConsentPurpose;
  readonly summary: string;
  /** The responder party id (set on grant/refuse; preserved through revoke), if any. */
  readonly responderPartyId?: string;
}

/**
 * @keystone/plugin-amendment-common — the §300.324 IEP-amendment FLOW contract.
 * Anyone on the matter FILES an amendment request; staff RESPOND, then either
 * CONSENT (apply without a meeting) or ROUTE_TO_MEETING (an ARD takes over);
 * the filer/staff may WITHDRAW. Pure.
 */
import { z } from "zod";
import { all, kindIn, policy, type Policy } from "@keystone/rights";
import { matterAccessExpr } from "@keystone/plugin-matter-common";

export const AMENDMENT_PLUGIN_ID = "amendment";
export const AMENDMENT_MACHINE_ID = "amendment.amendmentFlow";
export const AMENDMENT_WORKFLOW_TYPE = "amendment";

export const AMENDMENT_INITIATORS = ["parent", "district", "student"] as const;
export type AmendmentInitiator = (typeof AMENDMENT_INITIATORS)[number];

/** states: requested → under_review → applied | routed_to_meeting; + withdrawn. */
export const AMENDMENT_STATES = ["requested", "under_review", "applied", "routed_to_meeting", "withdrawn"] as const;
export type AmendmentState = (typeof AMENDMENT_STATES)[number];

// ── policies ─────────────────────────────────────────────────────────────────
/** Anyone on the matter may file or withdraw a request. */
const anyParticipant = all(kindIn("family", "student", "case_manager", "administrator"), matterAccessExpr);
/** Only staff respond / consent / route. */
const staff = all(kindIn("case_manager", "administrator"), matterAccessExpr);

export const amendmentFilePolicy: Policy = policy("amendment.file", anyParticipant);
export const amendmentWithdrawPolicy: Policy = policy("amendment.withdraw", anyParticipant);
export const amendmentRespondPolicy: Policy = policy("amendment.respond", staff);
export const amendmentConsentPolicy: Policy = policy("amendment.consent", staff);
export const amendmentRouteToMeetingPolicy: Policy = policy("amendment.routeToMeeting", staff);

export const AMENDMENT_TOPIC = "amendment/notices";

// ── tRPC inputs ──────────────────────────────────────────────────────────────
export const FileAmendmentInput = z.object({
  matterId: z.string().min(1),
  initiator: z.enum(AMENDMENT_INITIATORS),
  summary: z.string().min(1).max(2000),
});
export type FileAmendmentInput = z.infer<typeof FileAmendmentInput>;

export const AmendmentIdInput = z.object({ workflowId: z.string().min(1) });
export type AmendmentIdInput = z.infer<typeof AmendmentIdInput>;

export const ConsentAmendmentInput = z.object({
  workflowId: z.string().min(1),
  note: z.string().max(2000).optional(),
});
export type ConsentAmendmentInput = z.infer<typeof ConsentAmendmentInput>;

export const RouteToMeetingInput = z.object({
  workflowId: z.string().min(1),
  routedToArdWorkflowId: z.string().min(1),
  note: z.string().max(2000).optional(),
});
export type RouteToMeetingInput = z.infer<typeof RouteToMeetingInput>;

export interface AmendmentView {
  readonly id: string;
  readonly matterId: string;
  readonly state: AmendmentState;
  readonly initiator: AmendmentInitiator;
  readonly summary: string;
  readonly routedToArdWorkflowId: string | undefined;
  readonly responseNote: string | undefined;
}

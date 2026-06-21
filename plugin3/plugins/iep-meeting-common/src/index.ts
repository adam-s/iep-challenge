/**
 * @keystone/plugin-iep-meeting-common — the ARD lifecycle (§300.322) FLOW
 * contract. The ARD is a workflow row whose machine runs proposed → notice →
 * in_meeting → reconciled → adjourned_recording → active | active_with_exceptions
 * | rejected (the PARENT's signing posture decides the outcome; + recess/forced/
 * transferred/superseded branches). The §300.321 QUORUM rule + the recess
 * carve-outs are enforced as router pre-checks over the workflow row's
 * requiredRoles/participants/flags (the machine has no context hydration). Pure.
 */
import { z } from "zod";
import { all, kindIn, policy, type Policy } from "@keystone/rights";
import { matterAccessExpr } from "@keystone/plugin-matter-common";
import { REQUIRED_ROLES, type ParticipantRecord, type RequiredRole } from "@keystone/plugin-workflow-common";

export const IEP_MEETING_PLUGIN_ID = "iep-meeting";
export const ARD_MACHINE_ID = "iep-meeting.ardLifecycle";
export const ARD_WORKFLOW_TYPE = "ard";

/**
 * §300.324(b)(1)(i): the IEP is reviewed not less than ANNUALLY. The clock is
 * armed when an ARD goes active (the IEP takes effect) and satisfied when that
 * ARD leaves active (superseded / transferred); the lapse FLAGS the timeline.
 */
export const ANNUAL_REVIEW_CLOCK = "annual_review";
export const ANNUAL_REVIEW_DAYS = 365;

/**
 * The parent sign-and-return window: armed when the ARD adjourns for signatures,
 * satisfied when the parent's response lands (any posture — a decline IS a
 * response). The lapse FLAGS the timeline (per the per-clock promotion rule, the
 * implicit-reject TRANSITION is a deliberate later step, not an auto-fire).
 */
export const PARENT_RESPONSE_CLOCK = "parent_response";
export const PARENT_RESPONSE_DAYS = 30;

/** The 11 reachable ARD states. */
export const ARD_STATES = [
  "proposed",
  "notice_pending",
  "in_meeting",
  "reconciled",
  "recess_pending",
  "adjourned_recording",
  "forced_implementation",
  "active",
  "active_with_exceptions",
  "rejected",
  "superseded",
] as const;
export type ArdState = (typeof ARD_STATES)[number];

/**
 * The states in which an ARD's IEP is IN FORCE (fully or partially —
 * `active_with_exceptions` implements the accepted portions now, §300.300's
 * partial-consent nuance as a STATE, not a footnote). Going operative arms the
 * annual-review clock and supersedes any prior operative cycle; `rejected` is
 * deliberately NOT here (a declined IEP binds nothing).
 */
export const OPERATIVE_ARD_STATES = ["active", "active_with_exceptions"] as const;
export const isOperativeArdState = (state: string): boolean =>
  (OPERATIVE_ARD_STATES as readonly string[]).includes(state);

/**
 * §300.321 quorum: each required role must have at least one participant who
 * ATTENDED or was excused WITH the parent's written agreement on file. The
 * convene gate enforces this over the workflow row's requiredRoles/participants.
 */
export function hasQuorum(
  requiredRoles: readonly RequiredRole[],
  participants: readonly ParticipantRecord[],
): boolean {
  const present = (p: ParticipantRecord): boolean =>
    p.attendedAt !== undefined || p.excused?.agreementOnFile === true;
  return requiredRoles.every((role) => participants.some((p) => p.requiredRole === role && present(p)));
}

// ── policies ─────────────────────────────────────────────────────────────────
const staff = all(kindIn("case_manager", "administrator"), matterAccessExpr);
/** §300.530 force/finalize is an administrator-only escalation. */
const adminOnly = all(kindIn("administrator"), matterAccessExpr);

export const ardCreatePolicy: Policy = policy("iep-meeting.createArd", staff);
export const ardRecordAttendancePolicy: Policy = policy("iep-meeting.recordAttendance", staff);
export const ardSendNoticePolicy: Policy = policy("iep-meeting.sendNotice", staff);
export const ardWaiveNoticePolicy: Policy = policy("iep-meeting.waiveNoticeWindow", staff);
export const ardConvenePolicy: Policy = policy("iep-meeting.conveneMeeting", staff);
export const ardConsensusPolicy: Policy = policy("iep-meeting.consensusReached", staff);
export const ardSignAgreementPolicy: Policy = policy("iep-meeting.signAgreement", staff);
export const ardDisagreePolicy: Policy = policy("iep-meeting.disagree", staff);
export const ardWaiveRecessPolicy: Policy = policy("iep-meeting.waiveRecess", staff);
export const ardReconvenePolicy: Policy = policy("iep-meeting.reconvene", staff);
export const ardAdoptPolicy: Policy = policy("iep-meeting.adoptAsTransferred", staff);
export const ardSupersedePolicy: Policy = policy("iep-meeting.supersede", staff);
export const ardForceImplementationPolicy: Policy = policy("iep-meeting.forceImplementation", adminOnly);
export const ardFinalizeForcedPolicy: Policy = policy("iep-meeting.finalizeForced", adminOnly);

export const ARD_TOPIC = "iep-meeting/notices";

// ── tRPC inputs ──────────────────────────────────────────────────────────────
const participantSchema = z.object({
  personId: z.string().min(1),
  requiredRole: z.enum(REQUIRED_ROLES),
  attendedAt: z.string().optional(),
  signatureAt: z.string().optional(),
  agreement: z.enum(["agree", "agree_with_exceptions", "disagree"]).optional(),
  excused: z.object({ excusedAt: z.string(), agreementOnFile: z.boolean() }).optional(),
});

export const CreateArdInput = z.object({
  matterId: z.string().min(1),
  requiredRoles: z.array(z.enum(REQUIRED_ROLES)).min(1),
  scheduledAt: z.string().optional(),
  /** Discipline carve-outs (§300.530(b)/(g)) — block a recess when set. */
  activePhysicalDanger: z.boolean().optional(),
  expellableOffense: z.boolean().optional(),
});
export type CreateArdInput = z.infer<typeof CreateArdInput>;

export const ArdIdInput = z.object({ workflowId: z.string().min(1) });
export type ArdIdInput = z.infer<typeof ArdIdInput>;

export const RecordAttendanceInput = z.object({ workflowId: z.string().min(1), participant: participantSchema });
export type RecordAttendanceInput = z.infer<typeof RecordAttendanceInput>;

export const DisagreeInput = z.object({
  workflowId: z.string().min(1),
  recessStartedAt: z.string().min(1),
  recessEndsAt: z.string().min(1),
});
export type DisagreeInput = z.infer<typeof DisagreeInput>;

export const AdoptAsTransferredInput = z.object({ workflowId: z.string().min(1), priorDistrict: z.string().min(1) });
export type AdoptAsTransferredInput = z.infer<typeof AdoptAsTransferredInput>;

export const SupersedeInput = z.object({ workflowId: z.string().min(1), bySupersedingVersionId: z.string().min(1) });
export type SupersedeInput = z.infer<typeof SupersedeInput>;

export interface ArdView {
  readonly id: string;
  readonly matterId: string;
  readonly state: ArdState;
  readonly requiredRoles: readonly RequiredRole[];
  readonly participants: readonly ParticipantRecord[];
  /** Whether quorum is currently satisfied (for the UI; the convene gate is authoritative). */
  readonly quorumMet: boolean;
}

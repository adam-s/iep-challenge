/**
 * @keystone/plugin-workflow-common — the workflow primitive's shared contract.
 *
 * Workflow is the *temporal* entity: a matter holds many workflows over time
 * (annual reviews, reevaluations, manifestation determinations, evaluations,
 * amendments, PWNs). Each workflow has its own xstate machine instance keyed by
 * `workflow.id`; the `state` column mirrors that machine's current value so SQL
 * compliance queries ("every ARD where state='notice_pending' AND noticeSentAt
 * older than 5 days") run without decoding snapshots.
 *
 * Pure types/constants/validators — no drizzle, no hono, no backend-plugin-api,
 * so a future frontend can import it without dragging in node.
 */

export const WORKFLOW_PLUGIN_ID = "workflow";

/**
 * A SHARED realtime signal every workflow-advancing plugin publishes (alongside its
 * own topic) so matter-wide workflow views — the State-timeline tree, the journey on
 * the Change/PR tab — refetch on ANY stage change without subscribing to each
 * plugin's topic. Signal-only (no payload).
 */
export const WORKFLOW_TOPIC = "workflow/changed";

/**
 * The workflow lifecycle vocabulary. A const array (not a bare union) so there
 * is a RUNTIME value to validate against; the type is derived from it so the two
 * can never drift.
 *
 * `pwn` (§300.503 Prior Written Notice): the PWN *document* is the artifact, the
 * workflow row holds its lifecycle state — and shares the document's id so code
 * can navigate between them without a join column.
 */
export const WORKFLOW_TYPES = [
  "ard",
  "annual_review",
  "reevaluation",
  "evaluation",
  "eligibility",
  "manifestation",
  "amendment",
  "consent",
  "transfer_in",
  "pwn",
] as const;
export type WorkflowType = (typeof WORKFLOW_TYPES)[number];

/**
 * Required-signer / required-attendee role (IDEA §300.321). Per-workflow because
 * different workflow types carry different floors. A const array (single source
 * of truth) gives a runtime value to validate against — a typo'd role like
 * "sped_teacher" would otherwise slip past a cast and produce an unsatisfiable
 * quorum.
 */
export const REQUIRED_ROLES = [
  "parent",
  "lea_representative",
  "special_ed_teacher",
  "gen_ed_teacher",
  "evaluator",
  "related_service_provider",
] as const;
export type RequiredRole = (typeof REQUIRED_ROLES)[number];

/**
 * Agreement posture a participant takes on a workflow artifact — the
 * §300.321(a)(4) signature column for ARD, the parent-consent column for
 * Consent. The same three values across the suite.
 */
export type AgreementPosture = "agree" | "agree_with_exceptions" | "disagree";

export interface ParticipantRecord {
  readonly personId: string;
  readonly requiredRole: RequiredRole;
  readonly attendedAt?: string;
  readonly signatureAt?: string;
  readonly agreement?: AgreementPosture;
  readonly excused?: {
    readonly excusedAt: string;
    readonly agreementOnFile: boolean;
  };
}

export interface Workflow {
  readonly id: string;
  readonly matterId: string;
  readonly type: WorkflowType;
  /** Mirror of the xstate machine's current state value (the snapshot is authoritative). */
  readonly state: string;
  /** Qualified machine name (e.g. "iep-meeting.ardLifecycle") — which machine to hydrate against. */
  readonly machineId: string;

  readonly requiredRoles: readonly RequiredRole[];
  readonly participants: readonly ParticipantRecord[];

  // Timeline columns — mirrored from machine context after each advance.
  readonly scheduledAt?: string;
  readonly heldAt?: string;
  readonly noticeSentAt?: string;
  readonly recessStartedAt?: string;
  readonly recessEndsAt?: string;
  readonly finalizedAt?: string;

  readonly metadata: Readonly<Record<string, unknown>>;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreateWorkflowInput {
  readonly id: string;
  readonly matterId: string;
  readonly type: WorkflowType;
  readonly machineId: string;
  readonly state: string;
  readonly requiredRoles?: readonly RequiredRole[];
  readonly participants?: readonly ParticipantRecord[];
  readonly scheduledAt?: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export interface UpdateWorkflowInput {
  readonly state?: string;
  readonly participants?: readonly ParticipantRecord[];
  readonly scheduledAt?: string | null;
  readonly heldAt?: string | null;
  readonly noticeSentAt?: string | null;
  readonly recessStartedAt?: string | null;
  readonly recessEndsAt?: string | null;
  readonly finalizedAt?: string | null;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

// ── pure input validators (no service dep) ───────────────────────────────────
// Used by FLOW plugins that advance workflows. The service-aware target
// resolver (`workflowTarget`) lives in -backend, since it reads the service.

/** Pull a non-empty `workflowId` out of an action's raw input, or throw. */
export function requireWorkflowId(raw: unknown, action: string): string {
  if (raw === null || typeof raw !== "object") {
    throw new Error(`${action}: input must be an object`);
  }
  const id = (raw as Record<string, unknown>)["workflowId"];
  if (typeof id !== "string" || id.length === 0) {
    throw new Error(`${action}: workflowId is required`);
  }
  return id;
}

/**
 * Validate an attendance/participant payload before it can count toward a
 * §300.321 quorum. The quorum-relevant fields are checked strictly: `personId`
 * must be a non-empty string and `requiredRole` must be a known RequiredRole —
 * a malformed object or a spoofed/typo'd role would otherwise be cast straight
 * through and falsely satisfy (or never satisfy) the convene quorum. The
 * remaining optional fields are passed through; the state machine validates
 * posture/excusal.
 */
export function validateParticipant(raw: unknown, action: string): ParticipantRecord {
  if (raw === null || typeof raw !== "object") {
    throw new Error(`${action}: participant must be an object`);
  }
  const p = raw as Record<string, unknown>;
  if (typeof p["personId"] !== "string" || p["personId"].length === 0) {
    throw new Error(`${action}: participant.personId is required`);
  }
  const role = p["requiredRole"];
  if (typeof role !== "string" || !(REQUIRED_ROLES as readonly string[]).includes(role)) {
    throw new Error(
      `${action}: participant.requiredRole "${String(role)}" is invalid — must be one of ${REQUIRED_ROLES.join(", ")}`,
    );
  }
  if (p["attendedAt"] !== undefined && typeof p["attendedAt"] !== "string") {
    throw new Error(`${action}: participant.attendedAt must be a string`);
  }
  return p as unknown as ParticipantRecord;
}

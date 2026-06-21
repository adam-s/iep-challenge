// Workflow — the temporal entity. A matter holds many workflows
// over time (annual reviews, reevaluations, manifestation
// determinations, evaluations, amendments). Each workflow has its
// own xstate machine instance (per @plugin/runtime stateMachines
// primitive) keyed by workflow.id.

export type WorkflowType =
  | "ard"
  | "annual_review"
  | "reevaluation"
  | "evaluation"
  | "eligibility"
  | "manifestation"
  | "amendment"
  | "consent"
  | "transfer_in"
  // PWN (§300.503 Prior Written Notice). The PWN document is the
  // artifact; the workflow row holds the lifecycle state. workflow.id
  // shares the id of the paired PWN document so plugin code can
  // navigate between them without a separate join column.
  | "pwn";

// Required-signer / required-attendee role (IDEA §300.321). Per-
// workflow because different workflow types have different floors.
// Single source of truth — the const array gives a RUNTIME value to
// validate against (createArd / recordAttendance), and the type is
// derived from it so they can never drift. (A hand-written union had no
// runtime form, so an invalid role literal like "sped_teacher" slipped
// past createArd's cast and produced an unsatisfiable ARD quorum.)
export const REQUIRED_ROLES = [
  "parent",
  "lea_representative",
  "special_ed_teacher",
  "gen_ed_teacher",
  "evaluator",
  "related_service_provider",
] as const;

export type RequiredRole = (typeof REQUIRED_ROLES)[number];

// Agreement posture a participant takes on a workflow artifact —
// the §300.321(a)(4) signature column for ARD, the parent-consent
// column for Consent, etc. Same three values across the suite.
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
  // Mirror of the xstate machine's current state value. The
  // snapshot is the authoritative live state; this column is the
  // SQL-queryable projection. Two-way sync happens at advance time.
  readonly state: string;
  readonly machineId: string;

  readonly requiredRoles: readonly RequiredRole[];
  readonly participants: readonly ParticipantRecord[];

  // Timeline columns — mirrored from machine context after each
  // advance so SQL queries like "every ARD where state='notice_pending'
  // AND noticeSentAt < now()-5d" can run without snapshot decoding.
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

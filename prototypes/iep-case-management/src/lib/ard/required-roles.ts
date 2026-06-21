/**
 * §300.321 / 19 TAC §89.1050 ARD-composition calculator — OBL-010, OBL-049.
 *
 * Pure function. Given a student + meeting subtype + a couple of context
 * flags, returns the canonical required-role set. Then `roleStatus` checks
 * a participant list (with resolved role classification) against a given
 * role and reports present | excused_with_input | missing.
 *
 * Mirrors the shape of validatePwn / validateGoal: pure, deterministic,
 * no DB. Callers resolve participant role classification first (via
 * `role_assignments` for staff, the IS_LEGAL_PARTY_FOR edge for parents)
 * and pass `ParticipantLike` rows in.
 */

export type RoleKind =
  | "lea_representative"
  | "special_ed_teacher"
  | "gen_ed_teacher"
  | "parent"
  | "evaluator"
  | "transition_designee";

export interface RequiredRole {
  kind: RoleKind;
  /** Why this role is required for this ARD — used in UI detail strings. */
  rationale: string;
}

export interface RoleCalculatorInput {
  /** Student age at the scheduled meeting date. Drives transition_designee. */
  studentAgeAtMeeting: number;
  /** ARD subtype from meetings.subtype enum. */
  meetingSubtype: string;
  /**
   * True when the student has at least one active gen-ed section enrollment.
   * Gen-ed teacher is only required when the student "participates or may
   * participate in the general education environment" (34 CFR §300.321(a)(2)).
   */
  hasGenEdEnrollment: boolean;
  /**
   * True when the ARD will discuss new evaluation data — either the subtype
   * is eligibility_determination / reevaluation, or the case manager flagged
   * it explicitly during prep.
   */
  discussingNewEvaluationData: boolean;
}

/** Canonical §300.321 role set for an ARD. */
export function requiredRolesForArd(input: RoleCalculatorInput): RequiredRole[] {
  const roles: RequiredRole[] = [
    { kind: "lea_representative", rationale: "§300.321(a)(4) — LEA representative must convene." },
    { kind: "special_ed_teacher", rationale: "§300.321(a)(3) — at least one special-ed teacher of the child." },
    { kind: "parent", rationale: "§300.321(a)(1) — the parents of the child." },
  ];

  if (input.hasGenEdEnrollment) {
    roles.push({
      kind: "gen_ed_teacher",
      rationale: "§300.321(a)(2) — gen-ed teacher required when the child participates in general education.",
    });
  }

  if (
    input.discussingNewEvaluationData ||
    input.meetingSubtype === "initial_post_fie" ||
    input.meetingSubtype === "reevaluation"
  ) {
    roles.push({
      kind: "evaluator",
      rationale: "§300.321(a)(5) — individual who can interpret instructional implications of evaluation results.",
    });
  }

  // Texas extension: TEC §29.011 — transition planning required when student
  // turns 14, but the §300.321(b)(1) IDEA trigger (a representative who can
  // talk about transition services) is age 16+. We use the Texas floor to
  // require the designee.
  if (input.studentAgeAtMeeting >= 14) {
    roles.push({
      kind: "transition_designee",
      rationale: "TEC §29.011 + §300.321(b) — transition designee required at age 14+.",
    });
  }

  return roles;
}

/**
 * Loose participant shape — accepts what the prep page already resolves.
 * `resolvedRoleKind` is the result of role-classification (role_assignments
 * + parent edge); null when the person doesn't fit any required slot.
 */
export interface ParticipantLike {
  personId: string;
  displayName?: string | null;
  resolvedRoleKind: RoleKind | null;
  signatureAt?: string | null;
  excusedAt?: string | null;
  excusedInputProvided?: boolean | null;
  confirmedAt?: string | null;
}

export type ParticipantStatus = "present" | "excused_with_input" | "missing";

export interface RoleStatus {
  status: ParticipantStatus;
  /** When present/excused, who's filling the slot. */
  fillerName?: string;
}

export function roleStatus(
  role: RoleKind,
  participants: ParticipantLike[],
): RoleStatus {
  // Excusal with written input counts as covered (OBL-049).
  const excused = participants.find(
    (p) =>
      p.resolvedRoleKind === role &&
      p.excusedAt != null &&
      p.excusedInputProvided === true,
  );
  if (excused) {
    return { status: "excused_with_input", fillerName: excused.displayName ?? undefined };
  }
  // "Present" = invited (on the participant list) for this role. Signature
  // is a stricter check that the recordingGate handles separately at
  // recording time. The prep panel just needs to know someone is on the list.
  const present = participants.find(
    (p) =>
      p.resolvedRoleKind === role &&
      p.excusedAt == null,
  );
  if (present) {
    return { status: "present", fillerName: present.displayName ?? undefined };
  }
  return { status: "missing" };
}

/**
 * Map a `role_assignments.role_type` value to the §300.321 role kind it
 * fills. Returns null when the role isn't one of the required-role slots
 * (e.g. interpreter, advocate). Case managers fold into special_ed_teacher
 * per the current prep flow.
 */
export function classifyRoleAssignment(
  roleType: string | null | undefined,
): RoleKind | null {
  switch (roleType) {
    case "administrator":
      return "lea_representative";
    case "special_ed_teacher":
    case "case_manager":
      return "special_ed_teacher";
    case "gen_ed_teacher":
      return "gen_ed_teacher";
    case "evaluator":
      return "evaluator";
    case "transition_designee":
      return "transition_designee";
    default:
      return null;
  }
}

/** Human-readable label for a role kind. */
export function roleLabel(kind: RoleKind): string {
  switch (kind) {
    case "lea_representative":
      return "LEA representative";
    case "special_ed_teacher":
      return "Special-ed teacher";
    case "gen_ed_teacher":
      return "Gen-ed teacher";
    case "parent":
      return "Parent / legal guardian";
    case "evaluator":
      return "Evaluator";
    case "transition_designee":
      return "Transition designee";
  }
}

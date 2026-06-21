/**
 * Capability layer — typed RBAC + ABAC + ReBAC.
 *
 * Every state-changing endpoint calls canPerform() *first*, before any
 * DB write. Failure → 403 + recordAudit({ action: "<kind>.denied", … }).
 *
 * Combines four gates:
 *   1. Role gate       — persona kind in the allow-list for this action
 *   2. Relationship    — required graph_edge exists (TEACHES, CASE_MANAGES,
 *                        RESPONSIBLE_FOR, PROVIDES_SERVICE_TO, ...)
 *   3. Attribute       — relationship is active for asOf
 *   4. Consent         — placeholder for v3 (records-release, agency)
 *
 * Pure: given the persona, action, and the tenant's stored edges, returns a
 * deterministic Allow / Deny + reason. Callers must hand in the edge set.
 */

import type {
  ActingPersona,
  EdgePredicate,
  GraphEdge,
  PersonaKind,
} from "@/types/graph";

export type ActionKind =
  | { kind: "session.create"; serviceId: string; studentId: string }
  | { kind: "measurement.create"; goalId: string }
  | { kind: "goal.flagForRevision"; goalId: string }
  | { kind: "contact_log.create"; studentId: string }
  | {
      kind: "support_delivery.record";
      supportId: string;
      studentId: string;
      lessonId: string;
    }
  | { kind: "notice.acknowledge"; noticeId: string; recipientPersonId: string }
  | { kind: "notice.send"; studentId: string }
  | { kind: "progress_report.create"; iepVersionId: string }
  | { kind: "progress_report.approve"; iepVersionId: string }
  | { kind: "iep.finalize"; iepVersionId: string }
  | { kind: "iep.markImplementing"; iepVersionId: string }
  | { kind: "pwn.draft"; studentId: string }
  | { kind: "pwn.deliver"; pwnId: string; studentId: string }
  | { kind: "consent.record"; studentId: string }
  | { kind: "consent.respond"; consentId: string; studentId: string }
  | { kind: "consent.revoke"; consentId: string; studentId: string }
  | { kind: "pwn.acknowledge"; noticeId: string; studentId: string }
  | { kind: "records_request.create"; studentId: string }
  | { kind: "records_request.respond"; requestId: string; studentId: string }
  | { kind: "section_504_plan.create"; studentId: string }
  | { kind: "section_504_plan.finalize"; planId: string; studentId: string }
  | { kind: "evaluation.transition"; evaluationId: string; studentId: string }
  | { kind: "reed.record"; evaluationId: string; studentId: string }
  | { kind: "iep.recordSupplement"; iepVersionId: string; studentId: string; supplementKind: "autism" | "vi" }
  | { kind: "ard.compose"; studentId: string; meetingId: string }
  | { kind: "ard.attendance.respond"; meetingId: string; actorPersonId: string }
  | { kind: "ard.amendment.record"; studentId: string; iepVersionId: string }
  | { kind: "transition.consideration.record"; iepVersionId: string }
  | { kind: "transfer.manage"; studentId: string }
  | { kind: "surrogate.appoint"; studentId: string }
  | { kind: "discipline.manifest.record"; mdrId: string; studentId: string }
  | { kind: "iaes.acknowledge"; iaesId: string; studentId: string }
  | { kind: "restraint.document"; restraintId: string; studentId: string };

export type CanPerformContext = {
  edges: GraphEdge[];
  asOf?: Date;
};

export type CanPerformResult =
  | { ok: true }
  | { ok: false; reason: string };

const ALWAYS_ALLOWED_KINDS: PersonaKind[] = ["administrator"];

export function canPerform(
  persona: ActingPersona,
  action: ActionKind,
  ctx: CanPerformContext,
): CanPerformResult {
  // Admins bypass relationship checks (broad authoring + sign-off).
  // (Auditor persona is dropped in the new architecture; admin is the
  // closest broad-visibility role.)
  if (ALWAYS_ALLOWED_KINDS.includes(persona.kind)) {
    return { ok: true };
  }

  const asOf = ctx.asOf ?? new Date();
  const activeEdges = ctx.edges.filter((e) => isActive(e, asOf));

  switch (action.kind) {
    case "session.create": {
      const allowed = roleIn(persona.kind, [
        "related_service_provider",
        "case_manager",
      ]);
      if (!allowed) return deny(`role ${persona.kind} cannot create service sessions`);
      // Provider relationship: PROVIDES_SERVICE_TO student OR CASE_MANAGES student.
      const ok =
        hasEdge(activeEdges, "PROVIDES_SERVICE_TO", persona.personId, action.studentId) ||
        hasEdge(activeEdges, "CASE_MANAGES", persona.personId, action.studentId);
      return ok ? allow() : deny("not the service provider or case manager for this student");
    }

    // OBL-024 — SPED/RSP raise a "flag for revision" on a goal that's no
    // longer being met by the current IEP. Same relationship surface as
    // measurement.create: case manager, RESPONSIBLE_FOR the goal, or
    // teaches a section enrolling the student. CMs always allowed (they're
    // the receiving party but can also raise it).
    // Cluster 13 — CM logs a family-contact encounter (call, email, visit)
    // on a student in their caseload. CM-only verb; the log entry is
    // intentionally append-only at the route level (no edit verb exists).
    case "contact_log.create": {
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed)
        return deny(`role ${persona.kind} cannot log family contact`);
      const ok = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, action.studentId);
      return ok ? allow() : deny("not the case manager for this student");
    }

    case "goal.flagForRevision": {
      const allowed = roleIn(persona.kind, [
        "special_ed_teacher",
        "gen_ed_teacher",
        "related_service_provider",
        "case_manager",
      ]);
      if (!allowed)
        return deny(`role ${persona.kind} cannot flag a goal for revision`);
      const studentId = resolveStudentForGoal(activeEdges, action.goalId);
      if (!studentId) {
        return deny("could not resolve student from goal");
      }
      const cm = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, studentId);
      const responsible = hasEdgeWhere(
        activeEdges,
        (e) =>
          e.predicate === "RESPONSIBLE_FOR" &&
          e.subjectId === persona.personId &&
          e.objectId === action.goalId,
      );
      const teaches = teacherHasStudentInSection(activeEdges, persona.personId, studentId);
      return cm || responsible || teaches
        ? allow()
        : deny("must case-manage, be RESPONSIBLE_FOR the goal, or teach a section enrolling the student");
    }

    case "measurement.create": {
      const allowed = roleIn(persona.kind, [
        "gen_ed_teacher",
        "related_service_provider",
        "case_manager",
      ]);
      if (!allowed) return deny(`role ${persona.kind} cannot capture goal measurements`);
      // Resolve goal → iep_version → student via stored edges.
      const studentId = resolveStudentForGoal(activeEdges, action.goalId);
      if (!studentId) {
        return deny("could not resolve student from goal — is CONTAINS / HAS_ACTIVE_IEP edge missing?");
      }
      // Allow if persona case-manages the student, OR is RESPONSIBLE_FOR the goal/support
      // in that IEP, OR (for teachers) teaches a section the student is enrolled in.
      const cm = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, studentId);
      const responsible = hasEdgeWhere(
        activeEdges,
        (e) =>
          e.predicate === "RESPONSIBLE_FOR" &&
          e.subjectId === persona.personId &&
          e.objectId === action.goalId,
      );
      const teaches = teacherHasStudentInSection(activeEdges, persona.personId, studentId);
      return cm || responsible || teaches
        ? allow()
        : deny("must case-manage, be RESPONSIBLE_FOR the goal, or teach a section enrolling the student");
    }

    case "support_delivery.record": {
      const allowed = roleIn(persona.kind, [
        "gen_ed_teacher",
        "related_service_provider",
        "case_manager",
      ]);
      if (!allowed) return deny(`role ${persona.kind} cannot record support delivery`);
      // Either RESPONSIBLE_FOR this support, OR teaches a section enrolling the student.
      const responsible = hasEdge(
        activeEdges,
        "RESPONSIBLE_FOR",
        persona.personId,
        action.supportId,
      );
      const teaches = teacherHasStudentInSection(activeEdges, persona.personId, action.studentId);
      const cm = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, action.studentId);
      return responsible || teaches || cm
        ? allow()
        : deny("not RESPONSIBLE_FOR this support and not teaching/case-managing this student");
    }

    case "notice.acknowledge": {
      // Self-acknowledge only — only the named recipient can acknowledge their own notice.
      if (persona.personId !== action.recipientPersonId) {
        return deny("only the notice recipient may acknowledge");
      }
      if (persona.kind === "family") {
        return deny("guardians cannot acknowledge teacher implementation notices");
      }
      return allow();
    }

    case "notice.send": {
      // Sending / resending an implementation notice for a student. Limited
      // to staff who are connected to the student via case-management or
      // administration — same surface that owns /ieps/[id]/notify.
      const allowed = roleIn(persona.kind, [
        "case_manager",
        "administrator",
      ]);
      if (!allowed) return deny(`role ${persona.kind} cannot send notices`);
      if (persona.kind === "administrator") return allow();
      const ok = hasEdge(
        activeEdges,
        "CASE_MANAGES",
        persona.personId,
        action.studentId,
      );
      return ok ? allow() : deny("not the case manager for this student");
    }

    case "progress_report.create": {
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed) return deny(`role ${persona.kind} cannot create progress reports`);
      const studentId = resolveStudentForIepVersion(activeEdges, action.iepVersionId);
      if (!studentId) return deny("could not resolve student from iep_version");
      const ok = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, studentId);
      return ok ? allow() : deny("not the case manager for this student");
    }

    case "progress_report.approve": {
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed) return deny(`role ${persona.kind} cannot approve progress reports`);
      const studentId = resolveStudentForIepVersion(activeEdges, action.iepVersionId);
      if (!studentId) return deny("could not resolve student from iep_version");
      const ok = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, studentId);
      return ok ? allow() : deny("not the case manager for this student");
    }

    case "iep.finalize": {
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed) return deny(`role ${persona.kind} cannot finalize IEPs`);
      const studentId = resolveStudentForIepVersion(activeEdges, action.iepVersionId);
      if (!studentId) return deny("could not resolve student from iep_version");
      const ok = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, studentId);
      return ok ? allow() : deny("not the case manager for this student");
    }

    // OBL-008: CM declares "implementation underway" on a finalized IEP
    // version. Same gate as finalize — only the case manager assigned to
    // the version's student.
    case "iep.markImplementing": {
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed)
        return deny(`role ${persona.kind} cannot mark implementation underway`);
      const studentId = resolveStudentForIepVersion(activeEdges, action.iepVersionId);
      if (!studentId) return deny("could not resolve student from iep_version");
      const ok = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, studentId);
      return ok ? allow() : deny("not the case manager for this student");
    }

    // ADR-0004 PWN authoring: case managers + evaluators may draft for their
    // student; delivery is the same gate (admins handled at the top).
    case "pwn.draft":
    case "pwn.deliver": {
      const allowed = roleIn(persona.kind, ["case_manager", "evaluator"]);
      if (!allowed)
        return deny(`role ${persona.kind} cannot ${action.kind.replace(".", " ")}`);
      const cm = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, action.studentId);
      const eval_ = hasEdge(activeEdges, "RESPONSIBLE_FOR", persona.personId, action.studentId);
      return cm || eval_
        ? allow()
        : deny("not the case manager or assigned evaluator for this student");
    }

    // Consent: case manager records consent (always staff-side) + revocation.
    case "consent.record": {
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed)
        return deny(`role ${persona.kind} cannot record consent`);
      const ok = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, action.studentId);
      return ok ? allow() : deny("not the case manager for this student");
    }

    // OBL-048: revocation is verbed for both sides — case manager (paper-in
    // hand from the parent) OR the family persona acting on their own
    // child. Family gate is IS_LEGAL_PARTY_FOR; staff gate is CASE_MANAGES.
    case "consent.revoke": {
      if (persona.kind === "family") {
        const ok = hasEdge(
          activeEdges,
          "IS_LEGAL_PARTY_FOR",
          persona.personId,
          action.studentId,
        );
        return ok ? allow() : deny("not a legal party for this student");
      }
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed)
        return deny(`role ${persona.kind} cannot revoke consent`);
      const ok = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, action.studentId);
      return ok ? allow() : deny("not the case manager for this student");
    }

    // Family response to a pending consent request (OBL-001 / OBL-005 /
    // OBL-048): the legal party for the student grants or refuses. Allowed
    // only when an active IS_LEGAL_PARTY_FOR edge ties the persona to the
    // student.
    case "consent.respond": {
      if (persona.kind !== "family") {
        return deny(`role ${persona.kind} cannot respond to consent — family persona only`);
      }
      const ok = hasEdge(
        activeEdges,
        "IS_LEGAL_PARTY_FOR",
        persona.personId,
        action.studentId,
      );
      return ok ? allow() : deny("not a legal party for this student");
    }

    // Family acknowledgment of a Prior Written Notice (OBL-014). Same edge
    // gate as consent.respond. Acknowledgment does not change the
    // underlying decision; it records receipt.
    case "pwn.acknowledge": {
      if (persona.kind !== "family") {
        return deny(`role ${persona.kind} cannot acknowledge family PWN`);
      }
      const ok = hasEdge(
        activeEdges,
        "IS_LEGAL_PARTY_FOR",
        persona.personId,
        action.studentId,
      );
      return ok ? allow() : deny("not a legal party for this student");
    }

    // Records requests:
    //   • create — case manager (CASE_MANAGES edge) OR family (legal party).
    //     The family-initiated path is the OBL-047 parent-inspection right.
    //   • respond — case manager only.
    case "records_request.create": {
      if (persona.kind === "family") {
        const ok = hasEdge(
          activeEdges,
          "IS_LEGAL_PARTY_FOR",
          persona.personId,
          action.studentId,
        );
        return ok ? allow() : deny("not a legal party for this student");
      }
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed)
        return deny(`role ${persona.kind} cannot ${action.kind.replace(".", " ")}`);
      const ok = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, action.studentId);
      return ok ? allow() : deny("not the case manager for this student");
    }

    case "records_request.respond": {
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed)
        return deny(`role ${persona.kind} cannot ${action.kind.replace(".", " ")}`);
      const ok = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, action.studentId);
      return ok ? allow() : deny("not the case manager for this student");
    }

    // §504 plan: case manager OR 504-coordinator (modeled as administrator
    // until 504_coordinator persona is introduced).
    case "section_504_plan.create":
    case "section_504_plan.finalize": {
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed)
        return deny(`role ${persona.kind} cannot ${action.kind.replace(".", " ")}`);
      const ok = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, action.studentId);
      return ok ? allow() : deny("not the case manager for this student");
    }

    // Evaluator drives the FIIE pipeline (consent_pending → ... →
    // eligibility_determined). The relationship is RESPONSIBLE_FOR on the
    // student; falls back to CASE_MANAGES so a case manager can advance
    // an eval when the evaluator is offline.
    case "evaluation.transition": {
      const allowed = roleIn(persona.kind, ["evaluator", "case_manager"]);
      if (!allowed)
        return deny(`role ${persona.kind} cannot transition evaluations`);
      const ok =
        hasEdge(activeEdges, "RESPONSIBLE_FOR", persona.personId, action.studentId) ||
        hasEdge(activeEdges, "CASE_MANAGES", persona.personId, action.studentId);
      return ok ? allow() : deny("not assigned to this student's evaluation");
    }

    // OBL-025 + OBL-026 — Texas IEP supplements (autism / VI). CM-only
    // since the supplement attaches to an IEP version and CM owns
    // IEP authoring; same gate as iep.finalize.
    case "iep.recordSupplement": {
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed)
        return deny(`role ${persona.kind} cannot record IEP supplements`);
      const ok = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, action.studentId);
      return ok ? allow() : deny("not the case manager for this student");
    }

    // OBL-006 — REED recording. Same gate as evaluation.transition: the
    // assigned evaluator (RESPONSIBLE_FOR) or the case manager
    // (CASE_MANAGES). Per §300.305 the team reviews existing data
    // together, so either may capture the record.
    case "reed.record": {
      const allowed = roleIn(persona.kind, ["evaluator", "case_manager"]);
      if (!allowed)
        return deny(`role ${persona.kind} cannot record REED`);
      const ok =
        hasEdge(activeEdges, "RESPONSIBLE_FOR", persona.personId, action.studentId) ||
        hasEdge(activeEdges, "CASE_MANAGES", persona.personId, action.studentId);
      return ok ? allow() : deny("not assigned to this student's evaluation");
    }

    // §300.321 ARD composition: case manager (CASE_MANAGES) drives invitee
    // management + records excusal-with-input. Same gate as send-notice.
    case "ard.compose": {
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed) return deny(`role ${persona.kind} cannot compose ARDs`);
      const ok = hasEdge(
        activeEdges,
        "CASE_MANAGES",
        persona.personId,
        action.studentId,
      );
      return ok ? allow() : deny("not the case manager for this student");
    }

    // Self-action: an implementer RSVPing or signing for themselves at an
    // ARD they were invited to. Family personas don't act here (they have
    // their own consent/PWN gates); admins always allowed.
    case "ard.attendance.respond": {
      if (persona.personId !== action.actorPersonId) {
        return deny("only the named participant may respond for themselves");
      }
      if (persona.kind === "family") {
        return deny("family personas don't respond to ARD invitations here");
      }
      return allow();
    }

    // TEC §29.011 / §300.320(b) transition consideration: same gate as
    // iep.finalize — case manager via CASE_MANAGES on the version's student,
    // admin bypassed at the top. Resolves student from the IEP version via
    // stored HAS_ACTIVE_IEP edges.
    case "transition.consideration.record": {
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed) return deny(`role ${persona.kind} cannot record transition considerations`);
      const studentId = resolveStudentForIepVersion(activeEdges, action.iepVersionId);
      if (!studentId) return deny("could not resolve student from iep_version");
      const ok = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, studentId);
      return ok ? allow() : deny("not the case manager for this student");
    }

    // §300.519 surrogate-parent appointment: LEA-level administrative act,
    // admin only. Admins pass at the top-level bypass; the case here just
    // denies everyone else explicitly.
    case "surrogate.appoint": {
      return deny(`role ${persona.kind} cannot appoint surrogate parents — administrator only`);
    }

    // §300.323(g) / §300.323(e)(f) inter-district transfer: case manager
    // who case-manages the student drives both legs; admin always allowed.
    // The state machine in lib/students/transfer.ts owns per-transition
    // guards; this is just the role + relationship gate.
    case "transfer.manage": {
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed) return deny(`role ${persona.kind} cannot manage inter-district transfers`);
      const ok = hasEdge(
        activeEdges,
        "CASE_MANAGES",
        persona.personId,
        action.studentId,
      );
      return ok ? allow() : deny("not the case manager for this student");
    }

    // §300.324(a)(4) amendment-without-meeting: case manager records a
    // green-zone amendment for a student they case-manage. Admin allowed via
    // top-level bypass. The amendment-scope module enforces the field-kind
    // red-zone gate; this is purely the role/relationship layer.
    case "ard.amendment.record": {
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed) return deny(`role ${persona.kind} cannot record IEP amendments`);
      const ok = hasEdge(
        activeEdges,
        "CASE_MANAGES",
        persona.personId,
        action.studentId,
      );
      return ok ? allow() : deny("not the case manager for this student");
    }

    // §300.530(e) manifestation determination: admin signs (admins bypass
    // above); case manager may also record if they case-manage the student.
    case "discipline.manifest.record": {
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed) return deny(`role ${persona.kind} cannot record manifestation determinations`);
      const ok = hasEdge(
        activeEdges,
        "CASE_MANAGES",
        persona.personId,
        action.studentId,
      );
      return ok ? allow() : deny("not the case manager for this student");
    }

    // OBL-059 IAES + OBL-061 restraint ack endpoints are admin-only at this
    // stage (admins bypass above); a case manager attempt is denied for now.
    case "iaes.acknowledge":
    case "restraint.document": {
      return deny(`role ${persona.kind} cannot ${action.kind.replace(".", " ")} — admin only`);
    }
  }
}

// ---------- helpers ----------

function allow(): CanPerformResult {
  return { ok: true };
}
function deny(reason: string): CanPerformResult {
  return { ok: false, reason };
}
function roleIn(kind: PersonaKind, allowed: PersonaKind[]): boolean {
  return allowed.includes(kind);
}
function isActive(e: GraphEdge, asOf: Date): boolean {
  if (e.startAt && new Date(e.startAt) > asOf) return false;
  if (e.endAt && new Date(e.endAt) < asOf) return false;
  return true;
}
function hasEdge(
  edges: GraphEdge[],
  predicate: EdgePredicate,
  subjectId: string,
  objectId: string,
): boolean {
  return edges.some(
    (e) =>
      e.predicate === predicate &&
      e.subjectId === subjectId &&
      e.objectId === objectId,
  );
}
function hasEdgeWhere(
  edges: GraphEdge[],
  pred: (e: GraphEdge) => boolean,
): boolean {
  return edges.some(pred);
}

function teacherHasStudentInSection(
  edges: GraphEdge[],
  teacherId: string,
  studentId: string,
): boolean {
  const taughtSectionIds = new Set(
    edges
      .filter(
        (e) =>
          e.predicate === "TEACHES" &&
          e.subjectId === teacherId &&
          e.objectKind === "section",
      )
      .map((e) => e.objectId),
  );
  if (taughtSectionIds.size === 0) return false;
  return edges.some(
    (e) =>
      e.predicate === "ENROLLED_IN" &&
      e.subjectId === studentId &&
      taughtSectionIds.has(e.objectId),
  );
}

function resolveStudentForGoal(
  edges: GraphEdge[],
  goalId: string,
): string | null {
  // CONTAINS: iep_version → goal
  const versionId = edges.find(
    (e) =>
      e.predicate === "CONTAINS" &&
      e.subjectKind === "iep_version" &&
      e.objectKind === "goal" &&
      e.objectId === goalId,
  )?.subjectId;
  if (!versionId) return null;
  return resolveStudentForIepVersion(edges, versionId);
}

function resolveStudentForIepVersion(
  edges: GraphEdge[],
  iepVersionId: string,
): string | null {
  // HAS_ACTIVE_IEP: student → iep_version
  return (
    edges.find(
      (e) =>
        e.predicate === "HAS_ACTIVE_IEP" &&
        e.subjectKind === "student" &&
        e.objectId === iepVersionId,
    )?.subjectId ?? null
  );
}

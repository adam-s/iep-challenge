// Capability layer — typed RBAC + ABAC + ReBAC.
//
// Every state-changing endpoint calls canPerform() first, before any DB
// write. Failure → 403 + audit("<kind>.denied").
//
// Combines four gates:
//   1. Role gate    — persona kind in the allow-list for this action
//   2. Relationship — required graph edge exists (TEACHES, CASE_MANAGES, …)
//   3. Attribute    — relationship is active for asOf
//   4. Consent      — placeholder for v3 (records-release, agency)
//
// Pure: given the persona, action, and the stored edges, returns a
// deterministic Allow / Deny + reason. Callers hand in the edge set.

import type {
  ActingPersona,
  EdgePredicate,
  GraphEdge,
  PersonaKind,
} from "./types";

export type ActionKind =
  | { kind: "session.create"; serviceId: string; studentId: string }
  | { kind: "measurement.create"; goalId: string }
  | {
      kind: "support_delivery.record";
      supportId: string;
      studentId: string;
      lessonId: string;
    }
  | { kind: "notice.acknowledge"; noticeId: string; recipientPersonId: string }
  | { kind: "progress_report.create"; iepVersionId: string }
  | { kind: "progress_report.approve"; iepVersionId: string }
  | { kind: "iep.finalize"; iepVersionId: string }
  // Admin-only role management. The admin-bypass at the top of canPerform
  // already covers the happy path; the kinds exist so non-admin callers
  // are explicitly denied with a useful reason.
  | { kind: "role.grant"; targetPersonId: string }
  | { kind: "role.end"; grantId: string }
  // case-manager-driven ARD machine transitions, scoped to the student
  // via CASE_MANAGES. event is informational for logging/audit.
  | { kind: "iep.transition"; iepVersionId: string; event: string }
  // Goal authoring (create + edit). Scoped to the student via
  // CASE_MANAGES. There's no lifecycle gate yet — a case_manager can
  // update a goal on a `superseded` iep_version. Add a Zod refinement
  // when the supersession flow exists. v1 seed has no superseded
  // versions so the gap is latent.
  | { kind: "goal.create"; iepVersionId: string }
  | { kind: "goal.update"; goalId: string }
  // Audit-log viewer. Admin-only — the admin-bypass at the top
  // covers the happy path; the case here gives non-admin callers a
  // useful denial reason.
  | { kind: "audit.view" };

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
  if (persona.kind === "auditor") {
    return { ok: false, reason: "auditor role is read-only" };
  }
  if (ALWAYS_ALLOWED_KINDS.includes(persona.kind)) {
    return { ok: true };
  }

  const asOf = ctx.asOf ?? new Date();
  const activeEdges = ctx.edges.filter((e) => isActive(e, asOf));

  switch (action.kind) {
    case "session.create": {
      const allowed = roleIn(persona.kind, ["specialist", "case_manager"]);
      if (!allowed) return deny(`role ${persona.kind} cannot create service sessions`);
      const ok =
        hasEdge(activeEdges, "PROVIDES_SERVICE_TO", persona.personId, action.studentId) ||
        hasEdge(activeEdges, "CASE_MANAGES", persona.personId, action.studentId);
      return ok ? allow() : deny("not the service provider or case manager for this student");
    }

    case "measurement.create": {
      const allowed = roleIn(persona.kind, ["teacher", "specialist", "case_manager"]);
      if (!allowed) return deny(`role ${persona.kind} cannot capture goal measurements`);
      const studentId = resolveStudentForGoal(activeEdges, action.goalId);
      if (!studentId) {
        return deny("could not resolve student from goal — is CONTAINS / HAS_ACTIVE_IEP edge missing?");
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

    case "support_delivery.record": {
      const allowed = roleIn(persona.kind, ["teacher", "specialist", "case_manager"]);
      if (!allowed) return deny(`role ${persona.kind} cannot record support delivery`);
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
      if (persona.personId !== action.recipientPersonId) {
        return deny("only the notice recipient may acknowledge");
      }
      if (persona.kind === "guardian") {
        return deny("guardians cannot acknowledge teacher implementation notices");
      }
      return allow();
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

    case "iep.transition": {
      // OBL-035/037 carve-out: sign_agreement and the record_attendance
      // that immediately precedes it are signature-ceremony events. The
      // procedural requirement is that EACH required-role participant
      // signs their own row — that includes guardians, teachers,
      // specialists, and the LEA rep, not just the case_manager. So
      // for these two events the gate is "any persona may fire". The
      // mutation itself checks that the actor is a participant on the
      // meeting before stamping their row (ard-signed.ts L50-53).
      if (action.event === "sign_agreement" || action.event === "record_attendance") {
        return allow();
      }
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed) {
        return deny(`role ${persona.kind} cannot drive IEP transitions`);
      }
      const studentId = resolveStudentForIepVersion(activeEdges, action.iepVersionId);
      if (!studentId) return deny("could not resolve student from iep_version");
      const ok = hasEdge(activeEdges, "CASE_MANAGES", persona.personId, studentId);
      return ok ? allow() : deny("not the case manager for this student");
    }

    case "role.grant":
    case "role.end":
      // Admin bypass at the top of canPerform short-circuits the happy
      // path. Reaching this branch means the persona is non-admin (and
      // non-auditor, since auditors were rejected above) — deny.
      return deny(`role ${persona.kind} cannot manage role assignments`);

    case "goal.create": {
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed) return deny(`role ${persona.kind} cannot author goals`);
      const studentId = resolveStudentForIepVersion(
        activeEdges,
        action.iepVersionId,
      );
      if (!studentId) return deny("could not resolve student from iep_version");
      const ok = hasEdge(
        activeEdges,
        "CASE_MANAGES",
        persona.personId,
        studentId,
      );
      return ok ? allow() : deny("not the case manager for this student");
    }

    case "goal.update": {
      const allowed = roleIn(persona.kind, ["case_manager"]);
      if (!allowed) return deny(`role ${persona.kind} cannot edit goals`);
      const studentId = resolveStudentForGoal(activeEdges, action.goalId);
      if (!studentId) {
        return deny(
          "could not resolve student from goal — is the CONTAINS edge missing?",
        );
      }
      const ok = hasEdge(
        activeEdges,
        "CASE_MANAGES",
        persona.personId,
        studentId,
      );
      return ok ? allow() : deny("not the case manager for this student");
    }

    case "audit.view":
      // Admin bypass at the top of canPerform short-circuits the happy
      // path. Non-admin / non-auditor personas land here.
      return deny(`role ${persona.kind} cannot view the audit log`);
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
  return (
    edges.find(
      (e) =>
        e.predicate === "HAS_ACTIVE_IEP" &&
        e.subjectKind === "student" &&
        e.objectId === iepVersionId,
    )?.subjectId ?? null
  );
}

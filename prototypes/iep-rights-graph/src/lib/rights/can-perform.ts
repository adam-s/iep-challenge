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
  | {
      kind: "support_delivery.record";
      supportId: string;
      studentId: string;
      lessonId: string;
    }
  | { kind: "notice.acknowledge"; noticeId: string; recipientPersonId: string }
  | { kind: "progress_report.create"; iepVersionId: string }
  | { kind: "progress_report.approve"; iepVersionId: string }
  | { kind: "iep.finalize"; iepVersionId: string };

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
  // Admins bypass relationship checks; auditors are read-only and always denied write actions.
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
      const allowed = roleIn(persona.kind, [
        "specialist",
        "case_manager",
      ]);
      if (!allowed) return deny(`role ${persona.kind} cannot create service sessions`);
      // Provider relationship: PROVIDES_SERVICE_TO student OR CASE_MANAGES student.
      const ok =
        hasEdge(activeEdges, "PROVIDES_SERVICE_TO", persona.personId, action.studentId) ||
        hasEdge(activeEdges, "CASE_MANAGES", persona.personId, action.studentId);
      return ok ? allow() : deny("not the service provider or case manager for this student");
    }

    case "measurement.create": {
      const allowed = roleIn(persona.kind, [
        "teacher",
        "specialist",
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
        "teacher",
        "specialist",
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

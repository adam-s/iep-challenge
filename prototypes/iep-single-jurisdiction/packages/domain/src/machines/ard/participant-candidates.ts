/**
 * Suggest candidate participants for an ARD meeting by walking the
 * rights graph backwards from the student.
 *
 * For each missing required role, return user IDs who currently have
 * the matching relationship to the student. The mappings:
 *
 *   lea_representative   → no graph hint (admin/principal picks
 *                          themselves); caller defaults to district admin
 *   special_ed_teacher   → CASE_MANAGES (case manager IS the sped teacher
 *                          of record for the student in this system)
 *   gen_ed_teacher       → TEACHES the section the student is ENROLLED_IN
 *   parent               → GUARDIAN_OF
 *   evaluator            → no graph hint (specialist persona; caller
 *                          falls back to "any user with specialist role")
 *   transition_designee  → no graph hint (TEC §29.011; ≥14yo students)
 *
 * Pure function over the already-loaded edges. Lives in @iep/domain so
 * the participants UI can call it without React or DB access; the prep
 * page passes `edges = services.rights.loadActiveEdges()` and the
 * student ID, and renders the result as inline "+ Add" buttons.
 */

import type { GraphEdge } from "../../rights/types";
import type { ARDRequiredRole } from "./machine";

export type CandidateUser = { userId: string };

export type CandidatesByRole = Map<ARDRequiredRole, CandidateUser[]>;

export function listParticipantCandidates(
  edges: GraphEdge[],
  studentId: string,
  missingRoles: ARDRequiredRole[],
): CandidatesByRole {
  const out: CandidatesByRole = new Map();
  for (const role of missingRoles) {
    out.set(role, candidatesForRole(edges, studentId, role));
  }
  return out;
}

function candidatesForRole(
  edges: GraphEdge[],
  studentId: string,
  role: ARDRequiredRole,
): CandidateUser[] {
  switch (role) {
    case "parent":
      // GUARDIAN_OF (person → student) — every parent on file is a
      // candidate. The case_manager picks which to invite.
      return edges
        .filter(
          (e) =>
            e.predicate === "GUARDIAN_OF" &&
            e.subjectKind === "person" &&
            e.objectKind === "student" &&
            e.objectId === studentId,
        )
        .map((e) => ({ userId: e.subjectId }));

    case "special_ed_teacher":
      // CASE_MANAGES (person → student). One person typically; UI
      // shows just the case manager unless multiple were granted.
      return edges
        .filter(
          (e) =>
            e.predicate === "CASE_MANAGES" &&
            e.subjectKind === "person" &&
            e.objectKind === "student" &&
            e.objectId === studentId,
        )
        .map((e) => ({ userId: e.subjectId }));

    case "gen_ed_teacher": {
      // Walk: student ENROLLED_IN section ← TEACHES person. Unique by userId.
      const sectionIds = new Set(
        edges
          .filter(
            (e) =>
              e.predicate === "ENROLLED_IN" &&
              e.subjectKind === "student" &&
              e.subjectId === studentId &&
              e.objectKind === "section",
          )
          .map((e) => e.objectId),
      );
      if (sectionIds.size === 0) return [];
      const seen = new Set<string>();
      const out: CandidateUser[] = [];
      for (const e of edges) {
        if (
          e.predicate === "TEACHES" &&
          e.subjectKind === "person" &&
          e.objectKind === "section" &&
          sectionIds.has(e.objectId) &&
          !seen.has(e.subjectId)
        ) {
          seen.add(e.subjectId);
          out.push({ userId: e.subjectId });
        }
      }
      return out;
    }

    case "lea_representative":
    case "evaluator":
    case "transition_designee":
    case "related_service_provider":
    case "interpreter":
    case "advocate":
    case "other":
      // No graph hint. Caller falls back to "any user with the matching
      // role assignment" (services.directory.listPersonas).
      return [];
  }
}

/**
 * Pure rights-derivation. Given a set of stored edges and an acting persona,
 * compute which student/IEP-scoped resources the persona may view.
 *
 * Encoded as small predicates over GraphEdge[] so unit tests can assert
 * deterministic visibility without touching the database.
 */

import type {
  ActingPersona,
  EdgePredicate,
  GraphEdge,
  PersonaKind,
} from "@/types/graph";

export interface VisibilityScope {
  /** Students this persona may see at all. */
  studentIds: Set<string>;
  /** IEP versions this persona may see. */
  iepVersionIds: Set<string>;
  /** Sections (rosters) this persona may see. */
  sectionIds: Set<string>;
}

const ROLES_FULL_VISIBILITY: PersonaKind[] = ["administrator", "auditor"];

/**
 * Build a VisibilityScope for the persona by walking stored edges.
 *
 * Rules:
 *   - administrators / auditors see everything in scope.
 *   - guardians see only students they GUARDIAN_OF.
 *   - case managers see CASE_MANAGES students + their IEP versions.
 *   - teachers see students enrolled in sections they TEACH + IEP versions
 *     for those students.
 *   - specialists see PROVIDES_SERVICE_TO students + IEP versions for those.
 *
 * In every case, the IEP version → section linkage is via stored
 * ENROLLED_IN + HAS_ACTIVE_IEP edges; we derive the union here.
 */
export function deriveVisibility(
  persona: ActingPersona,
  edges: GraphEdge[],
): VisibilityScope {
  const studentIds = new Set<string>();
  const sectionIds = new Set<string>();

  if (ROLES_FULL_VISIBILITY.includes(persona.kind)) {
    // Full visibility within tenant — caller should already have filtered
    // edges to the persona's tenant. We collect every student/section/iep
    // referenced anywhere.
    for (const e of edges) {
      if (e.subjectKind === "student") studentIds.add(e.subjectId);
      if (e.objectKind === "student") studentIds.add(e.objectId);
      if (e.subjectKind === "section") sectionIds.add(e.subjectId);
      if (e.objectKind === "section") sectionIds.add(e.objectId);
    }
  } else if (persona.kind === "guardian") {
    for (const e of edges) {
      if (
        e.predicate === "GUARDIAN_OF" &&
        e.subjectId === persona.personId &&
        e.objectKind === "student"
      ) {
        studentIds.add(e.objectId);
      }
    }
  } else if (persona.kind === "case_manager") {
    for (const e of edges) {
      if (
        e.predicate === "CASE_MANAGES" &&
        e.subjectId === persona.personId &&
        e.objectKind === "student"
      ) {
        studentIds.add(e.objectId);
      }
    }
  } else if (persona.kind === "teacher") {
    // Sections the teacher teaches.
    for (const e of edges) {
      if (
        e.predicate === "TEACHES" &&
        e.subjectId === persona.personId &&
        e.objectKind === "section"
      ) {
        sectionIds.add(e.objectId);
      }
    }
    // Students enrolled in those sections.
    for (const e of edges) {
      if (
        e.predicate === "ENROLLED_IN" &&
        e.subjectKind === "student" &&
        e.objectKind === "section" &&
        sectionIds.has(e.objectId)
      ) {
        studentIds.add(e.subjectId);
      }
    }
    // Plus students for whom the teacher is RESPONSIBLE_FOR a support/service
    // (handled below alongside specialists).
  } else if (persona.kind === "specialist") {
    for (const e of edges) {
      if (
        e.predicate === "PROVIDES_SERVICE_TO" &&
        e.subjectId === persona.personId &&
        e.objectKind === "student"
      ) {
        studentIds.add(e.objectId);
      }
    }
  }

  // RESPONSIBLE_FOR adds visibility on the IEP that contains the obligation.
  // Useful for both teachers (responsible for accommodations) and specialists.
  if (persona.kind === "teacher" || persona.kind === "specialist") {
    const responsibleObligations = new Set<string>();
    for (const e of edges) {
      if (
        e.predicate === "RESPONSIBLE_FOR" &&
        e.subjectId === persona.personId
      ) {
        responsibleObligations.add(`${e.objectKind}:${e.objectId}`);
      }
    }
    if (responsibleObligations.size > 0) {
      // Find the iep_version that CONTAINS each obligation; visit students via HAS_ACTIVE_IEP.
      const containingVersions = new Set<string>();
      for (const e of edges) {
        if (
          e.predicate === "CONTAINS" &&
          e.subjectKind === "iep_version" &&
          responsibleObligations.has(`${e.objectKind}:${e.objectId}`)
        ) {
          containingVersions.add(e.subjectId);
        }
      }
      for (const e of edges) {
        if (
          e.predicate === "HAS_ACTIVE_IEP" &&
          e.subjectKind === "student" &&
          containingVersions.has(e.objectId)
        ) {
          studentIds.add(e.subjectId);
        }
      }
    }
  }

  // IEP versions for any visible student (HAS_ACTIVE_IEP).
  const iepVersionIds = new Set<string>();
  for (const e of edges) {
    if (
      e.predicate === "HAS_ACTIVE_IEP" &&
      e.subjectKind === "student" &&
      studentIds.has(e.subjectId)
    ) {
      iepVersionIds.add(e.objectId);
    }
  }

  return { studentIds, iepVersionIds, sectionIds };
}

/** Convenience: can the persona see a particular student? */
export function canSeeStudent(
  persona: ActingPersona,
  edges: GraphEdge[],
  studentId: string,
): boolean {
  return deriveVisibility(persona, edges).studentIds.has(studentId);
}

/** Convenience: can the persona see a particular IEP version? */
export function canSeeIepVersion(
  persona: ActingPersona,
  edges: GraphEdge[],
  iepVersionId: string,
): boolean {
  return deriveVisibility(persona, edges).iepVersionIds.has(iepVersionId);
}

/**
 * Filter an edge list down to edges visible to the persona — used by
 * /graph and /api/graph so the explorer only ever renders authorized edges.
 *
 * An edge is visible if either of its endpoints is a node visible to the
 * persona, or if both endpoints are public scope (org_unit, section the
 * persona may see, etc.).
 */
export function filterVisibleEdges(
  persona: ActingPersona,
  edges: GraphEdge[],
): GraphEdge[] {
  const scope = deriveVisibility(persona, edges);

  if (ROLES_FULL_VISIBILITY.includes(persona.kind)) return edges;

  return edges.filter((e) => isEndpointVisible(e, scope, persona.personId));
}

function isEndpointVisible(
  edge: GraphEdge,
  scope: VisibilityScope,
  personaPersonId: string,
): boolean {
  return (
    isNodeVisible(edge.subjectKind, edge.subjectId, scope, personaPersonId) ||
    isNodeVisible(edge.objectKind, edge.objectId, scope, personaPersonId)
  );
}

function isNodeVisible(
  kind: GraphEdge["subjectKind"],
  nodeId: string,
  scope: VisibilityScope,
  personaPersonId: string,
): boolean {
  if (kind === "student") return scope.studentIds.has(nodeId);
  if (kind === "iep_version") return scope.iepVersionIds.has(nodeId);
  if (kind === "section") return scope.sectionIds.has(nodeId);
  if (kind === "person") return nodeId === personaPersonId;
  // org_units and other shared context are always visible to logged-in personas.
  return kind === "org_unit";
}

/** Predicates considered "stored" facts vs derived. */
export const STORED_PREDICATES: ReadonlySet<EdgePredicate> = new Set([
  "HAS_ROLE",
  "SCOPED_TO",
  "GUARDIAN_OF",
  "TEACHES",
  "ENROLLED_IN",
  "MEMBER_OF",
  "PROVIDES_SERVICE_TO",
  "CASE_MANAGES",
  "HAS_ACTIVE_IEP",
  "CONTAINS",
  "RESPONSIBLE_FOR",
  "MUST_BE_INFORMED_OF",
  "OWNS",
  "ESCALATES_TO",
  "PROVES_NOTICE_FOR",
  "EVIDENCES",
  "ABOUT",
  "AUTHORIZES",
  "LIMITS",
]);

export const DERIVED_PREDICATES: ReadonlySet<EdgePredicate> = new Set([
  "MAY_VIEW",
  "MAY_MESSAGE_ABOUT",
  "MAY_RETRIEVE",
]);

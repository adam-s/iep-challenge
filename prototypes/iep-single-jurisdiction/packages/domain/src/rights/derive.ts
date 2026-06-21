// Pure rights derivation. Given a set of stored edges and an acting
// persona, compute which student/IEP-scoped resources the persona may
// view.

import type {
  ActingPersona,
  EdgePredicate,
  GraphEdge,
  PersonaKind,
} from "./types";

export interface VisibilityScope {
  studentIds: Set<string>;
  iepVersionIds: Set<string>;
  sectionIds: Set<string>;
}

const ROLES_FULL_VISIBILITY: PersonaKind[] = ["administrator", "auditor"];

export function deriveVisibility(
  persona: ActingPersona,
  edges: GraphEdge[],
): VisibilityScope {
  const studentIds = new Set<string>();
  const sectionIds = new Set<string>();

  if (ROLES_FULL_VISIBILITY.includes(persona.kind)) {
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
    for (const e of edges) {
      if (
        e.predicate === "TEACHES" &&
        e.subjectId === persona.personId &&
        e.objectKind === "section"
      ) {
        sectionIds.add(e.objectId);
      }
    }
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

export function canSeeStudent(
  persona: ActingPersona,
  edges: GraphEdge[],
  studentId: string,
): boolean {
  return deriveVisibility(persona, edges).studentIds.has(studentId);
}

export function canSeeIepVersion(
  persona: ActingPersona,
  edges: GraphEdge[],
  iepVersionId: string,
): boolean {
  return deriveVisibility(persona, edges).iepVersionIds.has(iepVersionId);
}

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
  return kind === "org_unit";
}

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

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

const ROLES_FULL_VISIBILITY: PersonaKind[] = ["administrator"];

/**
 * Build a VisibilityScope for the persona by walking stored edges.
 *
 * Rules:
 *   - administrators see everything in tenant scope.
 *   - family (parents / surrogates / adult students) see only students
 *     they IS_LEGAL_PARTY_FOR.
 *   - case_manager + special_ed_teacher: CASE_MANAGES students + their IEPs,
 *     PLUS (for special_ed_teacher) students enrolled in any TEACHES section.
 *   - gen_ed_teacher: students enrolled in sections they TEACH, plus students
 *     they are RESPONSIBLE_FOR (an accommodation/support).
 *   - related_service_provider: PROVIDES_SERVICE_TO students, plus students
 *     they are RESPONSIBLE_FOR (a service plan).
 *   - evaluator: students they are RESPONSIBLE_FOR an evaluation node on
 *     (modeled via RESPONSIBLE_FOR predicate; admin-scoped fallback until
 *     the evaluation-assignment workflow ships).
 *
 * In every case, the IEP version → student linkage is via stored
 * HAS_ACTIVE_IEP edges; we derive the union here.
 */
/**
 * Filter to edges that are *temporally active* at `asOf`. An edge is active
 * when:
 *   - `endAt` is null/undefined OR strictly after `asOf` AND
 *   - `startAt` is null/undefined OR ≤ `asOf`.
 *
 * The aged-in-adult and former-foster cases (red-team #7) depend on this:
 * once Aaliyah turned 18, her bio mother's IS_LEGAL_PARTY_FOR edge has
 * `endAt` set, and the rights engine must stop honoring it.
 */
function isEdgeActive(edge: GraphEdge, asOf: Date): boolean {
  if (edge.endAt) {
    const end = new Date(edge.endAt);
    if (Number.isFinite(end.getTime()) && end <= asOf) return false;
  }
  if (edge.startAt) {
    const start = new Date(edge.startAt);
    if (Number.isFinite(start.getTime()) && start > asOf) return false;
  }
  return true;
}

export function deriveVisibility(
  persona: ActingPersona,
  edges: GraphEdge[],
  asOf: Date = new Date(),
): VisibilityScope {
  // Drop ended edges up front so the per-role branches below can't pick up
  // a relationship that's no longer in force.
  edges = edges.filter((e) => isEdgeActive(e, asOf));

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
  } else if (persona.kind === "family") {
    for (const e of edges) {
      if (
        e.predicate === "IS_LEGAL_PARTY_FOR" &&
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
  } else if (persona.kind === "special_ed_teacher") {
    // SPED teachers carry case-manager-shaped scope but may also teach
    // resource-room / co-taught sections; union both relationships.
    for (const e of edges) {
      if (
        e.predicate === "CASE_MANAGES" &&
        e.subjectId === persona.personId &&
        e.objectKind === "student"
      ) {
        studentIds.add(e.objectId);
      }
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
  } else if (persona.kind === "evaluator") {
    // Evaluators see students they're RESPONSIBLE_FOR conducting an
    // evaluation for. The evaluation node type is not yet a graph node kind;
    // until then we recognize a metadata flag on RESPONSIBLE_FOR edges or
    // fall back to CASE_MANAGES-style scope on student edges.
    for (const e of edges) {
      if (
        e.predicate === "RESPONSIBLE_FOR" &&
        e.subjectId === persona.personId &&
        e.objectKind === "student"
      ) {
        studentIds.add(e.objectId);
      }
    }
  } else if (persona.kind === "gen_ed_teacher") {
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
  } else if (persona.kind === "related_service_provider") {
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
  if (
    persona.kind === "gen_ed_teacher" ||
    persona.kind === "related_service_provider" ||
    persona.kind === "special_ed_teacher"
  ) {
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
  asOf: Date = new Date(),
): boolean {
  return deriveVisibility(persona, edges, asOf).studentIds.has(studentId);
}

/** Convenience: can the persona see a particular IEP version? */
export function canSeeIepVersion(
  persona: ActingPersona,
  edges: GraphEdge[],
  iepVersionId: string,
  asOf: Date = new Date(),
): boolean {
  return deriveVisibility(persona, edges, asOf).iepVersionIds.has(iepVersionId);
}

/**
 * Filter an edge list down to edges visible to the persona.
 *
 * An edge is visible if either of its endpoints is a node visible to the
 * persona, or if both endpoints are public scope (org_unit, section the
 * persona may see, etc.).
 */
export function filterVisibleEdges(
  persona: ActingPersona,
  edges: GraphEdge[],
  asOf: Date = new Date(),
): GraphEdge[] {
  const scope = deriveVisibility(persona, edges, asOf);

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
  "IS_LEGAL_PARTY_FOR",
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

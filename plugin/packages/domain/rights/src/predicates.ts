/**
 * Pure primitives over the rights graph. Each function takes the
 * edge set as a parameter — no DB access inside; callers hand it in.
 *
 * These primitives are what app-specific gates (meetings'
 * `canPerform`, messages' audience resolver) compose on top of.
 */
import type { EdgePredicate, PersonaKind } from "./enums.js";
import { type Deny, type GraphEdge, type Viewer, deny } from "./types.js";

/** Drop edges whose date range excludes `asOf` (defaults to now). */
export function activeEdges<E extends GraphEdge>(
  edges: ReadonlyArray<E>,
  asOf?: Date,
): E[] {
  const cutoff = asOf ?? new Date();
  return edges.filter((e) => {
    if (e.startAt && new Date(e.startAt) > cutoff) return false;
    if (e.endAt && new Date(e.endAt) < cutoff) return false;
    return true;
  });
}

/**
 * Does the viewer have an edge of `predicate` to `objectId`?
 * Honors active-window filtering.
 */
export function viewerHasEdgeTo(
  viewer: Viewer,
  predicate: EdgePredicate,
  objectId: string,
  edges: ReadonlyArray<GraphEdge>,
  asOf?: Date,
): boolean {
  return activeEdges(edges, asOf).some(
    (e) =>
      e.predicate === predicate &&
      e.subjectId === viewer.personId &&
      e.objectId === objectId,
  );
}

/** Any edge from this viewer to `objectId`, regardless of predicate. */
export function viewerHasAnyEdgeTo(
  viewer: Viewer,
  objectId: string,
  edges: ReadonlyArray<GraphEdge>,
  asOf?: Date,
): boolean {
  return activeEdges(edges, asOf).some(
    (e) => e.subjectId === viewer.personId && e.objectId === objectId,
  );
}

/**
 * The set of object IDs (typically student IDs) the viewer can see,
 * derived from their persona's allowed predicates + active edges.
 *
 * Returns `"all"` for personas with universal visibility (admin,
 * auditor) so callers can short-circuit without iterating an empty
 * filter.
 */
export function visibleObjectIds(
  viewer: Viewer | null,
  edges: ReadonlyArray<GraphEdge>,
  options: { objectKind?: string; asOf?: Date } = {},
): "all" | Set<string> {
  if (!viewer) return new Set();
  if (viewer.kind === "administrator" || viewer.kind === "auditor") return "all";

  const allowed = PREDICATES_FOR_PERSONA[viewer.kind] ?? [];
  const out = new Set<string>();
  for (const e of activeEdges(edges, options.asOf)) {
    if (e.subjectId !== viewer.personId) continue;
    if (!allowed.includes(e.predicate)) continue;
    if (options.objectKind && e.objectKind && e.objectKind !== options.objectKind) {
      continue;
    }
    out.add(e.objectId);
  }
  return out;
}

/**
 * Persona → edge predicates that grant visibility over students.
 * Administrators + auditors are universal; the rest see only what
 * their named relationship grants.
 *
 * Order doesn't matter; the lookup unions all matches.
 *
 * Iter 1 (IEP product loop) expanded from 6 to 9 personas:
 *  - `family` (was `parent`) → `GUARDIAN_OF`
 *  - `special_ed_teacher` (split from `teacher`) → `TEACHES` + `CASE_MANAGES`
 *    (sped teachers commonly case-manage their caseload)
 *  - `gen_ed_teacher` (split from `teacher`) → `TEACHES`
 *  - `related_service_provider` (was `specialist`) → `EVALUATED` + `RESPONSIBLE_FOR`
 *  - `student` → `[]` for now; Iter 2 declares the `IS_STUDENT` predicate
 *    so the student persona sees its own record. Until then the
 *    student kind has no edge-derived visibility (will be augmented
 *    via the meetings plugin's access-control predicates batch).
 *  - `evaluator` → `EVALUATED`
 */
const PREDICATES_FOR_PERSONA: Record<PersonaKind, EdgePredicate[]> = {
  administrator: [],
  auditor: [],
  case_manager: ["CASE_MANAGES"],
  family: ["GUARDIAN_OF"],
  special_ed_teacher: ["TEACHES", "CASE_MANAGES"],
  gen_ed_teacher: ["TEACHES"],
  related_service_provider: ["EVALUATED", "RESPONSIBLE_FOR"],
  student: [],
  evaluator: ["EVALUATED"],
};

/**
 * Returns `null` if the viewer's role is in `allowed`, otherwise a
 * deny. Used by gates that want to short-circuit on role alone before
 * looking at edges.
 */
export function requireRole(
  viewer: Viewer,
  allowed: ReadonlyArray<PersonaKind>,
): Deny | null {
  if (!allowed.includes(viewer.kind)) {
    return deny(`role ${viewer.kind} cannot perform this action`);
  }
  return null;
}

/**
 * Returns `null` if the (subject, predicate, object) edge exists,
 * otherwise a deny. Used by gates that need a specific relationship.
 */
export function requireEdge(
  edges: ReadonlyArray<GraphEdge>,
  predicate: EdgePredicate,
  subjectId: string,
  objectId: string,
  asOf?: Date,
): Deny | null {
  const has = activeEdges(edges, asOf).some(
    (e) =>
      e.predicate === predicate &&
      e.subjectId === subjectId &&
      e.objectId === objectId,
  );
  if (!has) {
    return deny(`missing relationship ${predicate} (${subjectId} → ${objectId})`);
  }
  return null;
}

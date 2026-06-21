/**
 * Pure primitives over the rights graph. Each function takes the
 * edge set as a parameter — no DB access inside; callers hand it in.
 *
 * These primitives are what app-specific gates (meetings'
 * `canPerform`, messages' audience resolver) compose on top of.
 */
import type { EdgePredicate, PersonaKind } from "./enums.js";
import { type Deny, type GraphEdge, type Viewer, deny } from "./types.js";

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

  
  
  system: [],
};

export function requireRole(
  viewer: Viewer,
  allowed: ReadonlyArray<PersonaKind>,
): Deny | null {
  if (!allowed.includes(viewer.kind)) {
    return deny(`role ${viewer.kind} cannot perform this action`);
  }
  return null;
}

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

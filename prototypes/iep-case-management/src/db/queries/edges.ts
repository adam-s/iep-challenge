import { and, eq, gt, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db/client";
import { graphEdges } from "@/db/schema";
import type { GraphEdge } from "@/types/graph";

/**
 * SQL predicate that matches edges *temporally active* at `asOf`.
 *
 *   (end_at IS NULL OR end_at > asOf) AND
 *   (start_at IS NULL OR start_at <= asOf)
 *
 * Red-team #7 — aged-in adult students. When Aaliyah turned 18, her bio
 * mother's IS_LEGAL_PARTY_FOR edge gained an `end_at`; the family pages
 * were still querying without this filter, so the former parent could
 * still see her records. Every direct graph_edges query that drives a
 * persona-scoped read must use this predicate.
 */
export function edgeActiveAt(asOf: Date = new Date()): SQL {
  return and(
    or(isNull(graphEdges.endAt), gt(graphEdges.endAt, asOf)),
    or(isNull(graphEdges.startAt), lte(graphEdges.startAt, asOf)),
  ) as SQL;
}

// Re-export for the rare caller that needs raw access.
export { sql };

type EdgeRow = typeof graphEdges.$inferSelect;

/**
 * Single conversion from a Drizzle graph_edges row to the typed GraphEdge
 * we use throughout the app. Centralized so all consumers stay in sync if
 * the table shape changes.
 */
export function mapEdgeRow(r: EdgeRow): GraphEdge {
  return {
    id: r.id,
    predicate: r.predicate as GraphEdge["predicate"],
    subjectKind: r.subjectKind as GraphEdge["subjectKind"],
    subjectId: r.subjectId,
    objectKind: r.objectKind as GraphEdge["objectKind"],
    objectId: r.objectId,
    derived: r.derived,
    sourceBasis: r.sourceBasis,
    sourceRef: r.sourceRef ?? undefined,
    startAt: r.startAt?.toISOString() ?? null,
    endAt: r.endAt?.toISOString() ?? null,
  };
}

/**
 * Load all stored (non-derived) edges for a tenant. Used by API routes that
 * need to feed canPerform() / deriveVisibility() with the canonical
 * relationship set.
 */
export async function getTenantStoredEdges(tenantId: string): Promise<GraphEdge[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(graphEdges)
    .where(and(eq(graphEdges.tenantId, tenantId), eq(graphEdges.derived, false)));
  return rows.map(mapEdgeRow);
}

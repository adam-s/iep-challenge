import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { graphEdges } from "@/db/schema";
import type { GraphEdge } from "@/types/graph";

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

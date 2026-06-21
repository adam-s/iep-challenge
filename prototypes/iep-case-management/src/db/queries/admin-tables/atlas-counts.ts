import "server-only";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  disciplineIncidents,
  meetings,
  progressReports,
} from "@/db/schema";

export interface AtlasStateCount {
  state: string;
  count: number;
}

export interface AtlasCounts {
  ardSubtypes: AtlasStateCount[];
  disciplinePlacementStates: AtlasStateCount[];
  progressReportStatuses: AtlasStateCount[];
}

export async function getAtlasCounts(tenantId: string): Promise<AtlasCounts> {
  const db = getDb();
  const [ards, disc, pr] = await Promise.all([
    db
      .select({
        state: meetings.subtype,
        n: sql<number>`count(*)::int`,
      })
      .from(meetings)
      .where(eq(meetings.tenantId, tenantId))
      .groupBy(meetings.subtype),
    db
      .select({
        state: disciplineIncidents.placementState,
        n: sql<number>`count(*)::int`,
      })
      .from(disciplineIncidents)
      .where(eq(disciplineIncidents.tenantId, tenantId))
      .groupBy(disciplineIncidents.placementState),
    db
      .select({
        state: progressReports.status,
        n: sql<number>`count(*)::int`,
      })
      .from(progressReports)
      .where(eq(progressReports.tenantId, tenantId))
      .groupBy(progressReports.status),
  ]);

  const toRows = (rows: Array<{ state: string; n: number }>): AtlasStateCount[] =>
    rows
      .map((r) => ({ state: r.state, count: Number(r.n) }))
      .sort((a, b) => b.count - a.count);

  return {
    ardSubtypes: toRows(ards),
    disciplinePlacementStates: toRows(disc),
    progressReportStatuses: toRows(pr),
  };
}

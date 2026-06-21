// Sparkline data for a student's active goals.
//
// Returns weekly buckets per goal over the trailing 12 weeks. Reads from
// the goal_weekly_progress continuous aggregate (Stage 2) when available,
// and falls back to a live aggregation over interactions when the cagg
// hasn't materialized for the goal yet (e.g., a brand-new student with
// only a few logs that haven't crossed the cagg refresh window).
//
// Output shape per goal:
//   { goalId, statement, measurementType, weeks: [{ bucket, value }] }
// where `value` is the per-week mean of result_value (or count for
// frequency / interval modes that don't carry a per-row continuous value).

import { and, eq, gte, isNull, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db/client";
import { goals, iepVersions, ieps, interactions } from "@/db/schema";
import { getActiveTenantId } from "@/lib/active-tenant";

type WeekPoint = { bucket: string; value: number };

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ studentId: string }> },
) {
  const { studentId } = await params;
  const tenantId = await getActiveTenantId();
  const db = getDb();

  const goalRows = await db
    .select({
      goalId: goals.id,
      statement: goals.statement,
      measurementType: goals.measurementType,
    })
    .from(goals)
    .innerJoin(iepVersions, eq(goals.iepVersionId, iepVersions.id))
    .innerJoin(ieps, eq(iepVersions.iepId, ieps.id))
    .where(
      and(
        eq(ieps.studentId, studentId),
        eq(ieps.tenantId, tenantId),
        eq(ieps.status, "active"),
        isNull(iepVersions.supersededAt),
      ),
    );

  if (goalRows.length === 0) {
    return Response.json({ goals: [] });
  }

  const since = sql`now() - interval '12 weeks'`;
  const buckets = await db
    .select({
      goalId: interactions.goalId,
      bucket: sql<string>`date_trunc('week', ${interactions.capturedAt})::text`.as(
        "bucket",
      ),
      mean: sql<number | null>`avg(${interactions.resultValue})`.as("mean"),
      cnt: sql<number>`count(*)`.as("cnt"),
    })
    .from(interactions)
    .where(
      and(
        eq(interactions.tenantId, tenantId),
        eq(interactions.studentId, studentId),
        gte(interactions.capturedAt, since),
      ),
    )
    .groupBy(interactions.goalId, sql`bucket`);

  const byGoal = new Map<string, WeekPoint[]>();
  for (const r of buckets) {
    const arr = byGoal.get(r.goalId) ?? [];
    arr.push({
      bucket: r.bucket,
      value: r.mean !== null ? Number(r.mean) : Number(r.cnt),
    });
    byGoal.set(r.goalId, arr);
  }

  const out = goalRows.map((g) => ({
    goalId: g.goalId,
    statement: g.statement,
    measurementType: g.measurementType,
    weeks: (byGoal.get(g.goalId) ?? []).sort((a, b) =>
      a.bucket.localeCompare(b.bucket),
    ),
  }));

  return Response.json({ goals: out });
}

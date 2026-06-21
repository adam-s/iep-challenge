import { and, desc, eq, gte, sql } from "drizzle-orm";
import type { Database } from "../client";
import {
  type Interaction,
  type NewInteraction,
  interactions,
} from "../schema/interactions";

export async function createInteraction(
  db: Database,
  input: NewInteraction,
): Promise<Interaction> {
  const [row] = await db.insert(interactions).values(input).returning();
  return row;
}

// Recent interactions for a student, newest first. Used by the
// student-detail "Recent" tab + the cyclical progress report's
// evidence panel.
export async function listRecentForStudent(
  db: Database,
  studentId: string,
  limit = 20,
): Promise<Interaction[]> {
  return db
    .select()
    .from(interactions)
    .where(eq(interactions.studentId, studentId))
    .orderBy(desc(interactions.capturedAt))
    .limit(limit);
}

export async function listRecentForGoal(
  db: Database,
  goalId: string,
  limit = 20,
): Promise<Interaction[]> {
  return db
    .select()
    .from(interactions)
    .where(eq(interactions.goalId, goalId))
    .orderBy(desc(interactions.capturedAt))
    .limit(limit);
}

// Per-week mean for the last N weeks, grouped by goal. Returns one row
// per (goalId, week) bucket with a numeric mean resultValue and the
// count of interactions in that bucket. Buckets where every interaction
// had a null resultValue are dropped — count and mean are semantically
// distinct signals ("how often" vs. "how well") and conflating them
// produces a sparkline that misleads at a glance.
export async function getWeeklyProgress(
  db: Database,
  studentId: string,
  weeks = 12,
): Promise<Array<{ goalId: string; bucket: string; mean: number; count: number }>> {
  const rows = await db
    .select({
      goalId: interactions.goalId,
      bucket:
        sql<string>`date_trunc('week', ${interactions.capturedAt})::text`.as(
          "bucket",
        ),
      mean: sql<number | null>`avg(${interactions.resultValue})::float8`.as(
        "mean",
      ),
      count: sql<number>`count(*)::int`.as("count"),
    })
    .from(interactions)
    .where(
      and(
        eq(interactions.studentId, studentId),
        gte(
          interactions.capturedAt,
          sql`now() - (${weeks} || ' weeks')::interval`,
        ),
      ),
    )
    .groupBy(interactions.goalId, sql`bucket`);

  return rows
    .filter((r) => r.mean !== null)
    .map((r) => ({
      goalId: r.goalId,
      bucket: r.bucket,
      mean: r.mean as number,
      count: r.count,
    }));
}

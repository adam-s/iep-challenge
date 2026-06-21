import { and, between, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { goalMeasurements } from "@/db/schema";

/**
 * Fetch measurements captured by a specific author for a set of goals
 * inside a reporting window. Used by the progress-report prefill so RSP
 * and SPED authors can summarize *their own* data — not the aggregate
 * across all measurers.
 */
export async function listAuthorMeasurementsForGoals(args: {
  tenantId: string;
  authorPersonId: string;
  goalIds: string[];
  windowStart: Date;
  windowEnd: Date;
}) {
  if (args.goalIds.length === 0) return [];
  const db = getDb();
  return db
    .select({
      goalId: goalMeasurements.goalId,
      capturedAt: goalMeasurements.capturedAt,
      value: goalMeasurements.value,
      rubric: goalMeasurements.rubric,
    })
    .from(goalMeasurements)
    .where(
      and(
        eq(goalMeasurements.tenantId, args.tenantId),
        eq(goalMeasurements.capturedBy, args.authorPersonId),
        inArray(goalMeasurements.goalId, args.goalIds),
        between(goalMeasurements.capturedAt, args.windowStart, args.windowEnd),
      ),
    );
}

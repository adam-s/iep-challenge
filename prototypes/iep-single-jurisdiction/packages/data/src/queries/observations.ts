import { and, desc, gte, inArray } from "drizzle-orm";
import type { Database } from "../client";
import {
  type BehaviorObservation,
  behaviorObservations,
  type NewBehaviorObservation,
} from "../schema/observations";

// Teacher-side behavior observation log. Append-only — no update path.
// FBA / progress-report consumers read the recent window per student.

export async function createBehaviorObservation(
  db: Database,
  input: NewBehaviorObservation,
): Promise<BehaviorObservation> {
  const [row] = await db
    .insert(behaviorObservations)
    .values(input)
    .returning();
  return row;
}

export async function listBehaviorObservationsForStudents(
  db: Database,
  studentIds: string[],
  opts: { since?: Date } = {},
): Promise<BehaviorObservation[]> {
  if (studentIds.length === 0) return [];
  const conditions = [inArray(behaviorObservations.studentId, studentIds)];
  if (opts.since) {
    conditions.push(gte(behaviorObservations.occurredAt, opts.since));
  }
  return db
    .select()
    .from(behaviorObservations)
    .where(and(...conditions))
    .orderBy(desc(behaviorObservations.occurredAt));
}

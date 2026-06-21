import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { Database } from "../client";
import {
  type Evaluation,
  evaluations,
  type NewEvaluation,
  type NewReedRecord,
  type ReedRecord,
  reedRecords,
} from "../schema/evaluations";

// Evaluations + REED CRUD plus the triennial trigger query that backs
// the case-manager queue's "approaching / overdue" section. The
// per-band classification is a pure function in @iep/domain/evaluations;
// this layer pulls the most-recent eligibility-determined row per
// student and hands the caller a Map<studentId, lastEligibilityAt>.

export async function listEvaluations(
  db: Database,
): Promise<Evaluation[]> {
  return db.select().from(evaluations).orderBy(desc(evaluations.updatedAt));
}

export async function listEvaluationsForStudent(
  db: Database,
  studentId: string,
): Promise<Evaluation[]> {
  return db
    .select()
    .from(evaluations)
    .where(eq(evaluations.studentId, studentId))
    .orderBy(desc(evaluations.updatedAt));
}

export async function listEvaluationsForStudents(
  db: Database,
  studentIds: string[],
): Promise<Evaluation[]> {
  if (studentIds.length === 0) return [];
  return db
    .select()
    .from(evaluations)
    .where(inArray(evaluations.studentId, studentIds))
    .orderBy(desc(evaluations.updatedAt));
}

export async function getEvaluation(
  db: Database,
  id: string,
): Promise<Evaluation | undefined> {
  const [row] = await db
    .select()
    .from(evaluations)
    .where(eq(evaluations.id, id))
    .limit(1);
  return row;
}

export async function createEvaluation(
  db: Database,
  input: NewEvaluation,
): Promise<Evaluation> {
  const [row] = await db.insert(evaluations).values(input).returning();
  return row;
}

export async function updateEvaluation(
  db: Database,
  id: string,
  patch: Partial<NewEvaluation>,
): Promise<Evaluation | undefined> {
  const [row] = await db
    .update(evaluations)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(evaluations.id, id))
    .returning();
  return row;
}

// REED records — one row per (studentId, evaluationId) pair; the
// editor mutates in place rather than spawning a new row each save.
export async function getReedForEvaluation(
  db: Database,
  evaluationId: string,
): Promise<ReedRecord | undefined> {
  const [row] = await db
    .select()
    .from(reedRecords)
    .where(eq(reedRecords.evaluationId, evaluationId))
    .limit(1);
  return row;
}

// Bulk "has a REED been captured?" check across many evaluations.
// Used by every persona's landing shell to render a `REED ✓` badge on
// the eval queue row — the cross-persona surface signal for an act
// that doesn't transition the evaluation's state machine. Returns a
// Set<evaluationId> for O(1) lookup at render time.
export async function listEvaluationsWithReed(
  db: Database,
  evaluationIds: string[],
): Promise<Set<string>> {
  if (evaluationIds.length === 0) return new Set();
  const rows = await db
    .selectDistinct({ evaluationId: reedRecords.evaluationId })
    .from(reedRecords)
    .where(inArray(reedRecords.evaluationId, evaluationIds));
  // The schema marks reed_records.evaluation_id as nullable (legacy
  // shape: a REED can be authored before an evaluation row exists);
  // filter null out so callers can use Set<string>.has(id) without a
  // type cast.
  const out = new Set<string>();
  for (const r of rows) {
    if (r.evaluationId) out.add(r.evaluationId);
  }
  return out;
}

export async function upsertReedForEvaluation(
  db: Database,
  input: NewReedRecord,
): Promise<ReedRecord> {
  if (!input.evaluationId) {
    throw new Error(
      "upsertReedForEvaluation requires input.evaluationId",
    );
  }
  return db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: reedRecords.id })
      .from(reedRecords)
      .where(eq(reedRecords.evaluationId, input.evaluationId as string))
      .limit(1);
    if (existing.length === 0) {
      const [row] = await tx.insert(reedRecords).values(input).returning();
      return row;
    }
    const [row] = await tx
      .update(reedRecords)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(reedRecords.id, existing[0].id))
      .returning();
    return row;
  });
}

// Triennial trigger query — returns per-student most-recent
// eligibility-determined dates so the classifier in @iep/domain can
// band them. The query is bounded to the persona's visible students;
// caller passes the studentId scope.
export async function listMostRecentEligibilityForStudents(
  db: Database,
  studentIds: string[],
): Promise<Map<string, Date>> {
  if (studentIds.length === 0) return new Map();
  const rows = await db
    .select({
      studentId: evaluations.studentId,
      eligibilityDeterminedAt: evaluations.eligibilityDeterminedAt,
    })
    .from(evaluations)
    .where(
      and(
        inArray(evaluations.studentId, studentIds),
        isNotNull(evaluations.eligibilityDeterminedAt),
      ),
    )
    .orderBy(desc(evaluations.eligibilityDeterminedAt));

  const newestByStudent = new Map<string, Date>();
  for (const r of rows) {
    if (!r.eligibilityDeterminedAt) continue;
    if (newestByStudent.has(r.studentId)) continue; // rows already DESC
    const raw = r.eligibilityDeterminedAt as unknown as string | Date;
    const d = typeof raw === "string" ? new Date(`${raw}T00:00:00Z`) : raw;
    newestByStudent.set(r.studentId, d);
  }
  return newestByStudent;
}

// Convenience: per-state bucket counts. The queue page renders the
// totals next to the bucket headings; this is cheap enough to do as
// a single aggregate scan.
export async function countEvaluationsByStateForStudents(
  db: Database,
  studentIds: string[],
): Promise<Record<string, number>> {
  if (studentIds.length === 0) return {};
  const rows = await db
    .select({
      state: evaluations.state,
      count: sql<number>`count(*)::int`.as("count"),
    })
    .from(evaluations)
    .where(inArray(evaluations.studentId, studentIds))
    .groupBy(evaluations.state);
  const out: Record<string, number> = {};
  for (const r of rows) out[r.state] = r.count;
  return out;
}

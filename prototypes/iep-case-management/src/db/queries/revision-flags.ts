import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import { ardDecisions, persons, students, graphEdges } from "@/db/schema";

/**
 * OBL-024 — open "flag for revision" decisions on the CM's caseload that
 * haven't been attached to an interim ARD yet (meetingId IS NULL).
 *
 * Returned rows resolve flagger + student name for CareGapCard consumption.
 * Student + goal IDs are read from the decision's metadata (stamped at
 * insert by [POST /api/students/[id]/goals/[goalId]/flag-for-revision]).
 */
export type OpenRevisionFlag = {
  decisionId: string;
  decidedAt: Date;
  narrative: string;
  recorderName: string | null;
  studentId: string;
  studentName: string;
  goalId: string;
};

export async function listOpenRevisionFlagsForCaseManager(
  tenantId: string,
  caseManagerPersonId: string,
): Promise<OpenRevisionFlag[]> {
  const db = getDb();
  const caseEdges = await db
    .select({ studentId: graphEdges.objectId })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.predicate, "CASE_MANAGES"),
        eq(graphEdges.subjectId, caseManagerPersonId),
      ),
    );
  const studentIds = [...new Set(caseEdges.map((e) => e.studentId))];
  if (studentIds.length === 0) return [];

  const flags = await db
    .select({
      decisionId: ardDecisions.id,
      decidedAt: ardDecisions.decidedAt,
      narrative: ardDecisions.narrative,
      metadata: ardDecisions.metadata,
      recorderName: persons.displayName,
    })
    .from(ardDecisions)
    .leftJoin(persons, eq(persons.id, ardDecisions.recordedByPersonId))
    .where(
      and(
        eq(ardDecisions.tenantId, tenantId),
        eq(ardDecisions.kind, "flag_for_revision"),
        isNull(ardDecisions.meetingId),
      ),
    )
    .orderBy(desc(ardDecisions.decidedAt));

  const scoped = flags.flatMap((f) => {
    const meta = f.metadata as { studentId?: string; goalId?: string };
    if (!meta?.studentId || !meta?.goalId) return [];
    if (!studentIds.includes(meta.studentId)) return [];
    return [{ ...f, studentId: meta.studentId, goalId: meta.goalId }];
  });

  if (scoped.length === 0) return [];

  const studentRows = await db
    .select({ id: students.id, legalName: students.legalName })
    .from(students)
    .where(inArray(students.id, scoped.map((s) => s.studentId)));
  const nameById = new Map(studentRows.map((s) => [s.id, s.legalName]));

  return scoped.map((s) => ({
    decisionId: s.decisionId,
    decidedAt: s.decidedAt,
    narrative: s.narrative,
    recorderName: s.recorderName ?? null,
    studentId: s.studentId,
    studentName: nameById.get(s.studentId) ?? "(unknown student)",
    goalId: s.goalId,
  }));
}

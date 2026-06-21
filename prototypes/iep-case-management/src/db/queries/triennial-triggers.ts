import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import { evaluations, students } from "@/db/schema";
import type { ActingPersona } from "@/types/graph";
import { listStudents } from "./lists";
import {
  classifyTriennial,
  type TriennialBand,
  type TriennialClassification,
} from "@/lib/evaluations/triennial";

export type TriennialTriggerRow = {
  studentId: string;
  studentName: string;
  preferredName: string | null;
  lastEligibilityAt: Date;
  band: Extract<TriennialBand, "approaching" | "overdue">;
  daysUntilDue: number;
  dueAt: Date;
};

export type TriennialTriggerBuckets = {
  approaching: TriennialTriggerRow[];
  overdue: TriennialTriggerRow[];
};

/**
 * OBL-005 — students on the persona's caseload whose most-recent
 * comprehensive evaluation determined eligibility ≥ (3 years − 90 days)
 * ago. The classifier is pure (src/lib/evaluations/triennial.ts); this
 * just glues persona-scoping + the DB pull onto it.
 */
export async function listTriennialTriggers(
  tenantId: string,
  persona: ActingPersona,
  asOf: Date,
): Promise<TriennialTriggerBuckets> {
  const db = getDb();
  const visible = await listStudents(tenantId, persona);
  if (visible.length === 0) return { approaching: [], overdue: [] };
  const studentIds = visible.map((s) => s.id);
  const nameById = new Map(
    visible.map((s) => [
      s.id,
      { legalName: s.legalName, preferredName: s.preferredName },
    ]),
  );

  // Most-recent eligibility-determined row per student. We pull all and
  // pick the newest in-process — the result set is small enough that a
  // window-function isn't worth the complexity.
  const rows = await db
    .select({
      studentId: evaluations.studentId,
      eligibilityDeterminedAt: evaluations.eligibilityDeterminedAt,
    })
    .from(evaluations)
    .where(
      and(
        eq(evaluations.tenantId, tenantId),
        inArray(evaluations.studentId, studentIds),
        isNotNull(evaluations.eligibilityDeterminedAt),
      ),
    )
    .orderBy(desc(evaluations.eligibilityDeterminedAt));
  void students; // schema import for index alignment only

  const newestByStudent = new Map<string, Date>();
  for (const r of rows) {
    if (!r.eligibilityDeterminedAt) continue;
    if (newestByStudent.has(r.studentId)) continue;
    // eligibility_determined_at is a SQL date column; Drizzle hands it
    // back as a string for date type. Normalize to a Date for the
    // classifier.
    const raw = r.eligibilityDeterminedAt as unknown as string | Date;
    const d = typeof raw === "string" ? new Date(raw) : raw;
    newestByStudent.set(r.studentId, d);
  }

  const approaching: TriennialTriggerRow[] = [];
  const overdue: TriennialTriggerRow[] = [];
  for (const [studentId, last] of newestByStudent.entries()) {
    const classification: TriennialClassification | null = classifyTriennial(
      last,
      asOf,
    );
    if (!classification) continue;
    if (classification.band === "current") continue;
    const meta = nameById.get(studentId);
    if (!meta) continue;
    const row: TriennialTriggerRow = {
      studentId,
      studentName: meta.legalName,
      preferredName: meta.preferredName,
      lastEligibilityAt: last,
      band: classification.band,
      daysUntilDue: classification.daysUntilDue,
      dueAt: classification.dueAt,
    };
    if (classification.band === "overdue") overdue.push(row);
    else approaching.push(row);
  }

  // Newest-overdue / soonest-due first per bucket.
  overdue.sort((a, b) => a.daysUntilDue - b.daysUntilDue);
  approaching.sort((a, b) => a.daysUntilDue - b.daysUntilDue);
  return { approaching, overdue };
}

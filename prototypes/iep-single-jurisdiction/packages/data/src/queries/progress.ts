import { and, desc, eq } from "drizzle-orm";
import type { Database } from "../client";
import {
  type NewProgressReport,
  type NewProgressReportEntry,
  type ProgressReport,
  type ProgressReportEntry,
  progressReportEntries,
  progressReports,
} from "../schema/progress";

// Progress-report CRUD. Cyclical artifact per 34 CFR §300.320(a)(3) /
// OBL-009. One report per (iepVersionId × windowStart), enforced in app
// code (no unique constraint yet — the case-manager flow re-uses the
// existing draft on subsequent opens of the same window).

export async function getDraftReportForVersion(
  db: Database,
  iepVersionId: string,
): Promise<ProgressReport | undefined> {
  const rows = await db
    .select()
    .from(progressReports)
    .where(
      and(
        eq(progressReports.iepVersionId, iepVersionId),
        eq(progressReports.status, "draft"),
      ),
    )
    .orderBy(desc(progressReports.createdAt))
    .limit(1);
  return rows[0];
}

export async function getProgressReportById(
  db: Database,
  id: string,
): Promise<ProgressReport | undefined> {
  const rows = await db
    .select()
    .from(progressReports)
    .where(eq(progressReports.id, id));
  return rows[0];
}

export async function listProgressReportsForVersion(
  db: Database,
  iepVersionId: string,
): Promise<ProgressReport[]> {
  return db
    .select()
    .from(progressReports)
    .where(eq(progressReports.iepVersionId, iepVersionId))
    .orderBy(desc(progressReports.windowStart));
}

export async function createProgressReport(
  db: Database,
  input: NewProgressReport,
): Promise<ProgressReport> {
  const [row] = await db.insert(progressReports).values(input).returning();
  return row;
}

export async function updateProgressReport(
  db: Database,
  id: string,
  patch: Partial<NewProgressReport>,
): Promise<ProgressReport | undefined> {
  const [row] = await db
    .update(progressReports)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(progressReports.id, id))
    .returning();
  return row;
}

export async function listEntriesForReport(
  db: Database,
  progressReportId: string,
): Promise<ProgressReportEntry[]> {
  return db
    .select()
    .from(progressReportEntries)
    .where(eq(progressReportEntries.progressReportId, progressReportId));
}

// Upsert by (progress_report_id × goal_id). No DB constraint exists
// because the (report, goal) pair is enforced in app code — a delete +
// insert inside a transaction keeps the per-goal entry idempotent
// without a unique index migration. The case-manager UI re-saves the
// same entry as the narrative is edited.
export async function upsertProgressReportEntry(
  db: Database,
  input: NewProgressReportEntry,
): Promise<ProgressReportEntry> {
  return db.transaction(async (tx) => {
    await tx
      .delete(progressReportEntries)
      .where(
        and(
          eq(progressReportEntries.progressReportId, input.progressReportId),
          eq(progressReportEntries.goalId, input.goalId),
        ),
      );
    const [row] = await tx
      .insert(progressReportEntries)
      .values(input)
      .returning();
    return row;
  });
}

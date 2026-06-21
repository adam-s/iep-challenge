import { and, eq } from "drizzle-orm";
import type { DbOrTx } from "@/lib/audit";
import { getDb } from "@/db/client";
import {
  progressReportEntries,
  progressReports,
} from "@/db/schema";

export type ProgressEntryStatus =
  | "met"
  | "continued"
  | "modified"
  | "discontinued";

export interface ProgressReportRow {
  id: string;
  iepVersionId: string;
  windowStart: Date;
  windowEnd: Date;
  status: "draft" | "finalized" | "delivered";
  narrative: string | null;
  finalizedAt: Date | null;
  deliveredAt: Date | null;
}

export interface ProgressEntryRow {
  id: string;
  progressReportId: string;
  goalId: string;
  status: ProgressEntryStatus;
  narrative: string | null;
  overriddenAt: Date;
}

/**
 * Return the active (draft) progress report for an IEP version, creating one
 * if it doesn't exist. The case manager always has exactly one open report
 * per IEP version at a time; previous reports are finalized + delivered.
 */
export async function ensureDraftProgressReport(
  tx: DbOrTx,
  args: {
    tenantId: string;
    iepVersionId: string;
    windowStart: Date;
    windowEnd: Date;
    actorPersonId: string;
  },
): Promise<ProgressReportRow> {
  const existing = await tx
    .select()
    .from(progressReports)
    .where(
      and(
        eq(progressReports.tenantId, args.tenantId),
        eq(progressReports.iepVersionId, args.iepVersionId),
        eq(progressReports.status, "draft"),
      ),
    )
    .limit(1);
  if (existing[0]) {
    return toRow(existing[0]);
  }
  const [row] = await tx
    .insert(progressReports)
    .values({
      tenantId: args.tenantId,
      iepVersionId: args.iepVersionId,
      windowStart: args.windowStart,
      windowEnd: args.windowEnd,
      status: "draft",
      draftedByPersonId: args.actorPersonId,
    })
    .returning();
  return toRow(row);
}

export async function getProgressReportByIepVersion(
  tenantId: string,
  iepVersionId: string,
): Promise<ProgressReportRow | null> {
  const db = getDb();
  const rows = await db
    .select()
    .from(progressReports)
    .where(
      and(
        eq(progressReports.tenantId, tenantId),
        eq(progressReports.iepVersionId, iepVersionId),
      ),
    );
  if (rows.length === 0) return null;
  const draft = rows.find((r) => r.status === "draft");
  return toRow(draft ?? rows[0]);
}

export async function listEntriesForReport(
  tenantId: string,
  progressReportId: string,
): Promise<ProgressEntryRow[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(progressReportEntries)
    .where(
      and(
        eq(progressReportEntries.tenantId, tenantId),
        eq(progressReportEntries.progressReportId, progressReportId),
      ),
    );
  return rows.map((r) => ({
    id: r.id,
    progressReportId: r.progressReportId,
    goalId: r.goalId,
    status: r.status,
    narrative: r.narrative,
    overriddenAt: r.overriddenAt,
  }));
}

export async function upsertProgressEntry(
  tx: DbOrTx,
  args: {
    tenantId: string;
    progressReportId: string;
    goalId: string;
    status: ProgressEntryStatus;
    narrative?: string | null;
    actorPersonId: string;
  },
): Promise<ProgressEntryRow> {
  const existing = await tx
    .select()
    .from(progressReportEntries)
    .where(
      and(
        eq(progressReportEntries.tenantId, args.tenantId),
        eq(progressReportEntries.progressReportId, args.progressReportId),
        eq(progressReportEntries.goalId, args.goalId),
      ),
    )
    .limit(1);
  const now = new Date();
  if (existing[0]) {
    const [updated] = await tx
      .update(progressReportEntries)
      .set({
        status: args.status,
        narrative: args.narrative ?? existing[0].narrative,
        overriddenByPersonId: args.actorPersonId,
        overriddenAt: now,
      })
      .where(eq(progressReportEntries.id, existing[0].id))
      .returning();
    return {
      id: updated.id,
      progressReportId: updated.progressReportId,
      goalId: updated.goalId,
      status: updated.status,
      narrative: updated.narrative,
      overriddenAt: updated.overriddenAt,
    };
  }
  const [created] = await tx
    .insert(progressReportEntries)
    .values({
      tenantId: args.tenantId,
      progressReportId: args.progressReportId,
      goalId: args.goalId,
      status: args.status,
      narrative: args.narrative ?? null,
      overriddenByPersonId: args.actorPersonId,
      overriddenAt: now,
    })
    .returning();
  return {
    id: created.id,
    progressReportId: created.progressReportId,
    goalId: created.goalId,
    status: created.status,
    narrative: created.narrative,
    overriddenAt: created.overriddenAt,
  };
}

export async function finalizeProgressReport(
  tx: DbOrTx,
  args: {
    tenantId: string;
    progressReportId: string;
    actorPersonId: string;
  },
): Promise<ProgressReportRow> {
  const now = new Date();
  const [updated] = await tx
    .update(progressReports)
    .set({
      status: "delivered",
      finalizedAt: now,
      finalizedByPersonId: args.actorPersonId,
      deliveredAt: now,
    })
    .where(
      and(
        eq(progressReports.tenantId, args.tenantId),
        eq(progressReports.id, args.progressReportId),
        eq(progressReports.status, "draft"),
      ),
    )
    .returning();
  if (!updated) {
    throw new Error("progress report not found or already finalized");
  }
  return toRow(updated);
}

function toRow(r: typeof progressReports.$inferSelect): ProgressReportRow {
  return {
    id: r.id,
    iepVersionId: r.iepVersionId,
    windowStart: r.windowStart,
    windowEnd: r.windowEnd,
    status: r.status,
    narrative: r.narrative,
    finalizedAt: r.finalizedAt,
    deliveredAt: r.deliveredAt,
  };
}

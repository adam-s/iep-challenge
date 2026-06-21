import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { auditLogs } from "@/db/schema";
import {
  progressReportMachine,
  type ProgressReportEvent,
} from "@/lib/machines/progress-report";
import { buildTrajectory } from "@/lib/viz/buildTrajectory";
import type { TrajectoryStep } from "@/components/viz/types";

interface AuditRow {
  action: string;
  actorPersonId: string | null;
  occurredAt: Date;
  metadata: Record<string, unknown>;
}

function toMachineEvent(e: AuditRow): ProgressReportEvent | null {
  switch (e.action) {
    case "progress_report.draft.created":
      return {
        type: "create_draft",
        actorPersonId: e.actorPersonId ?? "",
        draftEventId: (e.metadata?.draftEventId as string | undefined) ?? "",
      };
    case "progress_report.submitted_for_review":
      return { type: "submit_for_review", actorPersonId: e.actorPersonId ?? "" };
    case "progress_report.changes_requested":
      return {
        type: "request_changes",
        actorPersonId: e.actorPersonId ?? "",
        reason: (e.metadata?.reason as string | undefined) ?? "",
        at: e.occurredAt.toISOString(),
      };
    case "progress_report.approved":
      return { type: "approve", actorPersonId: e.actorPersonId ?? "" };
    default:
      return null;
  }
}

export async function buildProgressReportTrajectory(args: {
  tenantId: string;
  progressReportId: string;
  iepVersionId: string;
}): Promise<{ currentState: string; trajectory: TrajectoryStep[] }> {
  const db = getDb();
  const rows = await db
    .select({
      action: auditLogs.action,
      actorPersonId: auditLogs.actorPersonId,
      occurredAt: auditLogs.occurredAt,
      metadata: auditLogs.metadata,
    })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.tenantId, args.tenantId),
        eq(auditLogs.resourceKind, "task"), // progress reports are tagged variably
        eq(auditLogs.resourceId, args.progressReportId),
      ),
    )
    .orderBy(asc(auditLogs.occurredAt));

  const events: AuditRow[] = rows.map((r) => ({
    action: r.action,
    actorPersonId: r.actorPersonId,
    occurredAt: r.occurredAt,
    metadata: (r.metadata ?? {}) as Record<string, unknown>,
  }));

  return buildTrajectory({
    machine: progressReportMachine,
    input: { iepVersionId: args.iepVersionId, changeRequests: [] },
    events,
    toMachineEvent,
    getAt: (e) => e.occurredAt.toISOString(),
    getActor: (e) => e.actorPersonId ?? undefined,
  });
}

/**
 * Forensic replay — walk every IEP version's progress_report.* domain_events
 * through the XState lifecycle machine and flag anomalies.
 *
 * What "anomaly" means here:
 *   - An audit event was written that doesn't match a legal transition for
 *     the machine's current state (e.g. an `approved` event when no draft
 *     exists, or an `approve` after another `approve`). The replay marks
 *     these as `ignored` — the machine remains in its valid state, but the
 *     event row is forensic evidence.
 *
 * Use cases:
 *   - Tamper detection: someone wrote a forged audit row.
 *   - Schema drift: the action set in audit_logs no longer matches what the
 *     machine knows about.
 *   - Manual fixes that bypassed the API.
 *
 * Run:   npm run forensic:replay
 * Exit:  0 if every IEP version replays cleanly, 1 if any anomaly found.
 */

import { and, asc, eq, like } from "drizzle-orm";
import { getDb } from "@/db/client";
import { domainEvents, iepVersions, ieps, students } from "@/db/schema";
import {
  replayProgressReport,
  type AuditReplayEvent,
} from "@/lib/machines/progress-report";

interface ReplayReport {
  iepVersionId: string;
  studentName: string;
  totalEvents: number;
  finalState: string;
  ignoredCount: number;
  ignoredActions: string[];
}

async function main(): Promise<void> {
  const db = getDb();

  // Pull every progress_report.* domain_event grouped by iep_version_id.
  const rows = await db
    .select({
      iepVersionId: domainEvents.aggregateId,
      eventType: domainEvents.eventType,
      occurredAt: domainEvents.occurredAt,
      payload: domainEvents.payload,
      tenantId: domainEvents.tenantId,
    })
    .from(domainEvents)
    .where(
      and(
        eq(domainEvents.aggregateKind, "iep_version"),
        like(domainEvents.eventType, "progress_report.%"),
      ),
    )
    .orderBy(asc(domainEvents.occurredAt));

  if (rows.length === 0) {
    console.log("No progress_report.* domain_events found. Nothing to replay.");
    process.exit(0);
  }

  // Group by iepVersionId.
  const byVersion = new Map<string, typeof rows>();
  for (const r of rows) {
    const existing = byVersion.get(r.iepVersionId) ?? [];
    byVersion.set(r.iepVersionId, [...existing, r]);
  }

  // Hydrate student names for the report.
  const versionIds = [...byVersion.keys()];
  const versionMeta = await db
    .select({
      id: iepVersions.id,
      studentName: students.legalName,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .innerJoin(students, eq(students.id, ieps.studentId))
    .where(eq(iepVersions.id, versionIds[0]));
  // Drizzle's inArray would be cleaner; for v2 dataset size, doing one-by-one
  // is fine and avoids a shaped helper import.
  const nameById = new Map(versionMeta.map((v) => [v.id, v.studentName]));
  for (const id of versionIds) {
    if (nameById.has(id)) continue;
    const [row] = await db
      .select({
        id: iepVersions.id,
        studentName: students.legalName,
      })
      .from(iepVersions)
      .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
      .innerJoin(students, eq(students.id, ieps.studentId))
      .where(eq(iepVersions.id, id))
      .limit(1);
    if (row) nameById.set(row.id, row.studentName);
  }

  const reports: ReplayReport[] = [];
  for (const [iepVersionId, events] of byVersion) {
    const replayInput: AuditReplayEvent[] = events.map((e) => ({
      action: e.eventType,
      actorPersonId:
        ((e.payload as Record<string, unknown>)?.actorPersonId as string) ?? "",
      at: e.occurredAt.toISOString(),
      metadata: e.payload as Record<string, unknown>,
    }));
    const result = replayProgressReport({ iepVersionId, events: replayInput });
    reports.push({
      iepVersionId,
      studentName: nameById.get(iepVersionId) ?? "(unknown student)",
      totalEvents: events.length,
      finalState: String(result.state),
      ignoredCount: result.ignored.length,
      ignoredActions: result.ignored.map((e) => e.action),
    });
  }

  // Sort: anomalies first.
  reports.sort((a, b) => b.ignoredCount - a.ignoredCount);

  const totalAnomalies = reports.reduce((acc, r) => acc + r.ignoredCount, 0);
  const anomalousVersions = reports.filter((r) => r.ignoredCount > 0).length;

  console.log("");
  console.log("Forensic replay — progress_report lifecycle");
  console.log("─".repeat(74));
  console.log(
    "STATE        EVENTS  IGNORED  STUDENT".padEnd(60) +
      "IEP VERSION",
  );
  console.log("─".repeat(74));
  for (const r of reports) {
    const line = [
      r.finalState.padEnd(12),
      String(r.totalEvents).padStart(6),
      String(r.ignoredCount).padStart(8),
      "  " + r.studentName.padEnd(30),
      r.iepVersionId.slice(0, 8) + "…",
    ].join(" ");
    console.log(line);
    if (r.ignoredCount > 0) {
      for (const action of r.ignoredActions) {
        console.log(`             └─ ignored: ${action}`);
      }
    }
  }
  console.log("─".repeat(74));
  console.log(
    `Replayed ${reports.length} IEP version${reports.length === 1 ? "" : "s"}, ${rows.length} event${rows.length === 1 ? "" : "s"}.`,
  );
  if (totalAnomalies > 0) {
    console.log(
      `⚠  ${totalAnomalies} anomalous event${totalAnomalies === 1 ? "" : "s"} across ${anomalousVersions} IEP version${anomalousVersions === 1 ? "" : "s"} — investigate these as potential tampering, schema drift, or manual writes.`,
    );
    process.exit(1);
  }
  console.log("✓  No anomalies — every event matched a legal transition.");
  process.exit(0);
}

main().catch((err) => {
  console.error("forensic-replay failed:", err);
  process.exit(2);
});

/**
 * Forensic replay — walk every state machine's domain events through its
 * lifecycle machine and flag anomalies.
 *
 * Machines covered:
 *   - progress_report.*  (aggregate: iep_version)
 *   - ard.*              (aggregate: meeting)
 *   - discipline.*       (aggregate: student-school-year tuple)
 *
 * Any event that does not match a legal transition for the machine's current
 * state is `ignored` — the machine remains in its valid state, but the event
 * row is forensic evidence (tamper / schema drift / manual write).
 *
 * Run:   npm run forensic:replay
 * Exit:  0 if every aggregate replays cleanly, 1 if any anomaly found.
 */

import { asc, eq, like, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import { domainEvents, iepVersions, ieps, students, meetings } from "@/db/schema";
import {
  replayProgressReport,
  type AuditReplayEvent,
} from "@/lib/machines/progress-report";
import { replayARDLifecycle } from "@/lib/machines/ard-lifecycle";
import { replayDiscipline } from "@/lib/machines/discipline";

interface ReplayReport {
  machine: "progress_report" | "ard" | "discipline";
  aggregateId: string;
  label: string;
  totalEvents: number;
  finalState: string;
  ignoredCount: number;
  ignoredActions: string[];
}

async function main(): Promise<void> {
  const db = getDb();

  const rows = await db
    .select({
      aggregateKind: domainEvents.aggregateKind,
      aggregateId: domainEvents.aggregateId,
      eventType: domainEvents.eventType,
      occurredAt: domainEvents.occurredAt,
      payload: domainEvents.payload,
    })
    .from(domainEvents)
    .where(
      or(
        like(domainEvents.eventType, "progress_report.%"),
        like(domainEvents.eventType, "ard.%"),
        like(domainEvents.eventType, "discipline.%"),
      ),
    )
    .orderBy(asc(domainEvents.occurredAt));

  if (rows.length === 0) {
    console.log("No replay-eligible domain_events found. Nothing to replay.");
    process.exit(0);
  }

  const reports: ReplayReport[] = [];

  // ----- progress_report -----
  const progressRows = rows.filter(
    (r) =>
      r.aggregateKind === "iep_version" && r.eventType.startsWith("progress_report."),
  );
  const byVersion = new Map<string, typeof progressRows>();
  for (const r of progressRows) {
    const existing = byVersion.get(r.aggregateId) ?? [];
    byVersion.set(r.aggregateId, [...existing, r]);
  }
  const versionIds = [...byVersion.keys()];
  const versionMeta = versionIds.length
    ? await db
        .select({ id: iepVersions.id, studentName: students.legalName })
        .from(iepVersions)
        .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
        .innerJoin(students, eq(students.id, ieps.studentId))
    : [];
  const studentByVersion = new Map(versionMeta.map((v) => [v.id, v.studentName]));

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
      machine: "progress_report",
      aggregateId: iepVersionId,
      label: studentByVersion.get(iepVersionId) ?? "(unknown student)",
      totalEvents: events.length,
      finalState: String(result.state),
      ignoredCount: result.ignored.length,
      ignoredActions: result.ignored.map((e) => e.action),
    });
  }

  // ----- ARD lifecycle -----
  const ardRows = rows.filter(
    (r) => r.aggregateKind === "meeting" && r.eventType.startsWith("ard."),
  );
  const byMeeting = new Map<string, typeof ardRows>();
  for (const r of ardRows) {
    const existing = byMeeting.get(r.aggregateId) ?? [];
    byMeeting.set(r.aggregateId, [...existing, r]);
  }
  const meetingIds = [...byMeeting.keys()];
  const meetingMeta = meetingIds.length
    ? await db
        .select({ id: meetings.id, subtype: meetings.subtype })
        .from(meetings)
    : [];
  const subtypeByMeeting = new Map(meetingMeta.map((m) => [m.id, m.subtype]));

  for (const [meetingId, events] of byMeeting) {
    const replayInput: AuditReplayEvent[] = events.map((e) => ({
      action: e.eventType,
      actorPersonId:
        ((e.payload as Record<string, unknown>)?.actorPersonId as string) ?? "",
      at: e.occurredAt.toISOString(),
      metadata: e.payload as Record<string, unknown>,
    }));
    const subtype = subtypeByMeeting.get(meetingId) ?? "annual";
    const result = replayARDLifecycle({
      meetingId,
      subtype: subtype as Parameters<typeof replayARDLifecycle>[0]["subtype"],
      events: replayInput,
    });
    reports.push({
      machine: "ard",
      aggregateId: meetingId,
      label: `${subtype} ARD`,
      totalEvents: events.length,
      finalState: String(result.state),
      ignoredCount: result.ignored.length,
      ignoredActions: result.ignored.map((e) => e.action),
    });
  }

  // ----- Discipline -----
  const disciplineRows = rows.filter(
    (r) => r.aggregateKind === "student" && r.eventType.startsWith("discipline."),
  );
  const byStudent = new Map<string, typeof disciplineRows>();
  for (const r of disciplineRows) {
    const existing = byStudent.get(r.aggregateId) ?? [];
    byStudent.set(r.aggregateId, [...existing, r]);
  }
  const studentIds = [...byStudent.keys()];
  const studentMeta = studentIds.length
    ? await db.select({ id: students.id, legalName: students.legalName }).from(students)
    : [];
  const nameByStudent = new Map(studentMeta.map((s) => [s.id, s.legalName]));

  for (const [studentId, events] of byStudent) {
    const replayInput: AuditReplayEvent[] = events.map((e) => ({
      action: e.eventType,
      actorPersonId:
        ((e.payload as Record<string, unknown>)?.actorPersonId as string) ?? "",
      at: e.occurredAt.toISOString(),
      metadata: e.payload as Record<string, unknown>,
    }));
    const result = replayDiscipline({
      studentId,
      schoolYear:
        ((events[0]?.payload as Record<string, unknown>)?.schoolYear as string) ??
        "2025-2026",
      events: replayInput,
    });
    reports.push({
      machine: "discipline",
      aggregateId: studentId,
      label: nameByStudent.get(studentId) ?? "(unknown student)",
      totalEvents: events.length,
      finalState: String(result.state),
      ignoredCount: result.ignored.length,
      ignoredActions: result.ignored.map((e) => e.action),
    });
  }

  if (reports.length === 0) {
    console.log("No replay-eligible aggregates found. Nothing to replay.");
    process.exit(0);
  }

  reports.sort((a, b) => b.ignoredCount - a.ignoredCount);

  const totalAnomalies = reports.reduce((acc, r) => acc + r.ignoredCount, 0);
  const anomalousAggregates = reports.filter((r) => r.ignoredCount > 0).length;

  console.log("");
  console.log("Forensic replay — all lifecycle machines");
  console.log("─".repeat(86));
  console.log(
    "MACHINE        STATE                EVENTS  IGNORED  LABEL".padEnd(72) + "AGGREGATE",
  );
  console.log("─".repeat(86));
  for (const r of reports) {
    const line = [
      r.machine.padEnd(13),
      r.finalState.padEnd(20),
      String(r.totalEvents).padStart(6),
      String(r.ignoredCount).padStart(8),
      "  " + r.label.padEnd(30),
      r.aggregateId.slice(0, 8) + "…",
    ].join(" ");
    console.log(line);
    if (r.ignoredCount > 0) {
      for (const action of r.ignoredActions) {
        console.log(`              └─ ignored: ${action}`);
      }
    }
  }
  console.log("─".repeat(86));
  console.log(
    `Replayed ${reports.length} aggregate${reports.length === 1 ? "" : "s"}, ${rows.length} event${rows.length === 1 ? "" : "s"}.`,
  );
  if (totalAnomalies > 0) {
    console.log(
      `⚠  ${totalAnomalies} anomalous event${totalAnomalies === 1 ? "" : "s"} across ${anomalousAggregates} aggregate${anomalousAggregates === 1 ? "" : "s"} — investigate as potential tampering, schema drift, or manual writes.`,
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

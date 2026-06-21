import {
  type AuditReplayEvent,
  replayARDLifecycle,
} from "@iep/domain/machines";
import { sql } from "drizzle-orm";
import { createPostgresClient } from "../client";
import { listDomainEventsForAggregate } from "../queries/audit";

// Forensic replay — read every ard.* domain event, group by IEP
// version, walk each group through replayARDLifecycle, and report
// anomalies. Exits 0 if every aggregate replays cleanly, 1 if any
// event was ignored (guard fail / no handler / unknown action).
//
// Useful in CI as a "the audit stream stays consistent" guard — if
// the machine ever rejects a previously-valid event after a chart
// change, this surfaces it before users find out.
//
// Lifted from prototypes/iep-case-management/scripts/forensic-replay.ts.

async function main(): Promise<void> {
  const url =
    process.env.DATABASE_URL ??
    "postgres://postgres:postgres@localhost:5438/iep_app";
  const { db, client } = createPostgresClient(url);

  try {
    const aggregateRows = await db.execute<{ aggregate_id: string }>(
      sql`SELECT DISTINCT aggregate_id FROM domain_events WHERE aggregate_kind = 'iep_version'`,
    );

    let anomalyCount = 0;
    const perAggregate: Array<{
      iepVersionId: string;
      eventCount: number;
      finalState: string;
      trajectoryCount: number;
      ignoredCount: number;
    }> = [];

    for (const row of aggregateRows) {
      const id = row.aggregate_id;
      const events = await listDomainEventsForAggregate(db, "iep_version", id);
      const ardOnly = events.filter((e) => e.eventType.startsWith("ard."));
      if (ardOnly.length === 0) continue;

      const replayInput: AuditReplayEvent[] = ardOnly.map((e) => ({
        action: e.eventType,
        actorPersonId:
          (e.payload as { actorPersonId?: string }).actorPersonId ?? "",
        at: e.occurredAt.toISOString(),
        metadata: e.payload as Record<string, unknown>,
      }));

      const r = replayARDLifecycle({
        meetingId: "",
        subtype: "annual",
        events: replayInput,
      });
      anomalyCount += r.ignored.length;
      perAggregate.push({
        iepVersionId: id,
        eventCount: ardOnly.length,
        finalState: r.state,
        trajectoryCount: r.trajectory.length,
        ignoredCount: r.ignored.length,
      });
    }

    console.log("forensic-replay:");
    console.log(`  iep_versions:     ${perAggregate.length}`);
    console.log(`  total anomalies:  ${anomalyCount}`);
    for (const row of perAggregate) {
      const mark = row.ignoredCount === 0 ? "✓" : "✗";
      console.log(
        `  ${mark} ${row.iepVersionId.slice(0, 8)}…  events=${row.eventCount}  state=${row.finalState}  ignored=${row.ignoredCount}`,
      );
    }
    process.exitCode = anomalyCount === 0 ? 0 : 1;
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((err) => {
  console.error("forensic-replay failed:", err);
  process.exit(1);
});

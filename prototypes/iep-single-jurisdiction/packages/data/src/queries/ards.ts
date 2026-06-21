import {
  type ARDState,
  type AuditReplayEvent,
  replayARDLifecycle,
} from "@iep/domain/machines";
import { and, asc, eq, inArray } from "drizzle-orm";
import type { Database } from "../client";
import { auditLogs } from "../schema/audit";
import { SCENARIOS, SCENARIOS_BY_SLUG, scenarioId } from "../seed/scenarios";

// Lightweight ARD queries scoped to scenario meetings — i.e. the seeded
// rows backing /scenarios + /scenarios/[slug]. Reads the audit_log chain
// for a given meeting and replays it through @iep/domain/machines's
// `replayARDLifecycle` to derive {currentState, trajectory, ignored}.
//
// Lifted from prototypes/iep-ard-lifecycle/src/db/queries/ards.ts. The
// prototype joined meetings.metadata->>'scenarioSlug'; this monorepo
// has neither metadata nor tenant on `meetings`, so the slug→meeting
// linkage runs through deterministic ids (scenarioId(slug, "meeting")).

export interface ScenarioArdRow {
  slug: string;
  title: string;
  description: string;
  subtype: string;
  meetingId: string;
  currentState: ARDState;
  trajectoryLength: number;
  ignoredCount: number;
  totalSteps: number;
}

export interface ScenarioArdDetail extends ScenarioArdRow {
  trajectory: Array<{
    event: string;
    from: ARDState;
    to: ARDState;
    at: string;
    actorPersonId?: string;
  }>;
  ignored: Array<{ at: string; action: string; reason: string }>;
  events: Array<{
    id: string;
    occurredAt: Date;
    action: string;
    actorPersonId: string | null;
    metadata: Record<string, unknown>;
  }>;
  legalNotes: string[];
}

export interface ListScenarioArdsResult {
  rows: ScenarioArdRow[];
  totalSteps: number;
  totalScenarios: number;
}

export async function listScenarioArds(
  db: Database,
): Promise<ListScenarioArdsResult> {
  const meetingIds = SCENARIOS.map((s) => scenarioId(s.slug, "meeting"));
  const rows = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      occurredAt: auditLogs.occurredAt,
      actorPersonId: auditLogs.actorPersonId,
      metadata: auditLogs.metadata,
      meetingId: auditLogs.resourceId,
    })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.resourceKind, "meeting"),
        inArray(auditLogs.resourceId, meetingIds),
      ),
    )
    .orderBy(asc(auditLogs.occurredAt));

  const byMeeting = new Map<string, typeof rows>();
  for (const r of rows) {
    const bucket = byMeeting.get(r.meetingId) ?? [];
    bucket.push(r);
    byMeeting.set(r.meetingId, bucket);
  }

  const result: ScenarioArdRow[] = SCENARIOS.map((s) => {
    const meetingId = scenarioId(s.slug, "meeting");
    const events = (byMeeting.get(meetingId) ?? []).map(rowToReplayEvent);
    const replay = replayARDLifecycle({
      meetingId,
      subtype: s.subtype,
      initialContext: s.initialContext,
      events,
    });
    return {
      slug: s.slug,
      title: s.title,
      description: s.description,
      subtype: s.subtype,
      meetingId,
      currentState: replay.state,
      trajectoryLength: replay.trajectory.length,
      ignoredCount: replay.ignored.length,
      totalSteps: s.steps.length,
    };
  });

  return {
    rows: result,
    totalSteps: SCENARIOS.reduce((a, s) => a + s.steps.length, 0),
    totalScenarios: SCENARIOS.length,
  };
}

export async function getScenarioArdBySlug(
  db: Database,
  slug: string,
): Promise<ScenarioArdDetail | null> {
  const scenario = SCENARIOS_BY_SLUG[slug];
  if (!scenario) return null;
  const meetingId = scenarioId(slug, "meeting");

  const eventRows = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      occurredAt: auditLogs.occurredAt,
      actorPersonId: auditLogs.actorPersonId,
      metadata: auditLogs.metadata,
    })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.resourceKind, "meeting"),
        eq(auditLogs.resourceId, meetingId),
      ),
    )
    .orderBy(asc(auditLogs.occurredAt));

  const events = eventRows.map(rowToReplayEvent);
  const replay = replayARDLifecycle({
    meetingId,
    subtype: scenario.subtype,
    initialContext: scenario.initialContext,
    events,
  });

  return {
    slug,
    title: scenario.title,
    description: scenario.description,
    subtype: scenario.subtype,
    meetingId,
    currentState: replay.state,
    trajectoryLength: replay.trajectory.length,
    ignoredCount: replay.ignored.length,
    totalSteps: scenario.steps.length,
    trajectory: replay.trajectory,
    ignored: replay.ignored.map((ig) => ({
      at: ig.event.at,
      action: ig.event.action,
      reason: ig.reason,
    })),
    events: eventRows.map((r) => ({
      id: r.id,
      occurredAt: r.occurredAt,
      action: r.action,
      actorPersonId: r.actorPersonId,
      metadata: (r.metadata ?? {}) as Record<string, unknown>,
    })),
    legalNotes: scenario.legalNotes,
  };
}

function rowToReplayEvent(row: {
  action: string;
  occurredAt: Date;
  actorPersonId: string | null;
  metadata: Record<string, unknown> | null;
}): AuditReplayEvent {
  return {
    action: row.action,
    actorPersonId: row.actorPersonId ?? "unknown",
    at: row.occurredAt.toISOString(),
    metadata: (row.metadata ?? {}) as Record<string, unknown>,
  };
}

/** Number of audit events currently on the scenario's meeting row. */
export async function countScenarioEvents(
  db: Database,
  slug: string,
): Promise<number> {
  const meetingId = scenarioId(slug, "meeting");
  const rows = await db
    .select({ id: auditLogs.id })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.resourceKind, "meeting"),
        eq(auditLogs.resourceId, meetingId),
      ),
    );
  return rows.length;
}

/** Append one audit event to the scenario's meeting. */
export async function appendScenarioEvent(
  db: Database,
  input: {
    slug: string;
    action: string;
    metadata: Record<string, unknown>;
  },
): Promise<void> {
  const meetingId = scenarioId(input.slug, "meeting");
  await db.insert(auditLogs).values({
    actorPersonId: null,
    action: input.action,
    resourceKind: "meeting",
    resourceId: meetingId,
    occurredAt: new Date(),
    metadata: input.metadata,
  });
}

/** Wipe every audit event on the scenario's meeting (reset to t=0). */
export async function resetScenarioEvents(
  db: Database,
  slug: string,
): Promise<void> {
  const meetingId = scenarioId(slug, "meeting");
  await db
    .delete(auditLogs)
    .where(
      and(
        eq(auditLogs.resourceKind, "meeting"),
        eq(auditLogs.resourceId, meetingId),
      ),
    );
}

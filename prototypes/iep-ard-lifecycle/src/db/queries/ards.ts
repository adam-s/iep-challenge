import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  auditLogs,
  meetings,
  students,
  type MeetingParticipant,
  type SpecialFactorsConsidered,
} from "@/db/schema";
import {
  type ARDParticipant,
  type ARDRequiredRole,
  type ARDState,
  type ARDSubtype,
  type AuditReplayEvent,
  replayARDLifecycle,
} from "@/lib/machines/ard-lifecycle";

export interface ArdRow {
  meetingId: string;
  studentId: string;
  studentName: string;
  subtype: ARDSubtype;
  scenarioSlug: string | null;
  scenarioTitle: string | null;
  currentState: ARDState;
  trajectoryLength: number;
  ignoredCount: number;
}

const DEFAULT_REQUIRED_ROLES: ARDRequiredRole[] = [
  "lea_representative",
  "parent",
  "gen_ed_teacher",
  "special_ed_teacher",
];

function meetingInitialContext(
  participants: MeetingParticipant[],
  metadata: Record<string, unknown>,
) {
  return {
    participants: meetingParticipantsToMachine(participants),
    requiredRoles:
      (metadata.requiredRoles as ARDRequiredRole[] | undefined) ??
      DEFAULT_REQUIRED_ROLES,
    activePhysicalDanger: Boolean(metadata.activePhysicalDanger),
    expellableOffense: Boolean(metadata.expellableOffense),
  };
}

export async function listArds(tenantId: string): Promise<ArdRow[]> {
  const db = getDb();
  const rows = await db
    .select({
      meetingId: meetings.id,
      studentId: meetings.studentId,
      studentName: students.legalName,
      subtype: meetings.subtype,
      participants: meetings.participants,
      metadata: meetings.metadata,
    })
    .from(meetings)
    .innerJoin(students, eq(students.id, meetings.studentId))
    .where(eq(meetings.tenantId, tenantId))
    .orderBy(asc(students.legalName));

  const out: ArdRow[] = [];
  for (const r of rows) {
    if (!r.subtype) continue;
    const events = await getMeetingAuditEvents(tenantId, r.meetingId);
    const meta = (r.metadata ?? {}) as Record<string, unknown>;
    const replay = replayARDLifecycle({
      meetingId: r.meetingId,
      subtype: r.subtype as ARDSubtype,
      initialContext: meetingInitialContext(r.participants, meta),
      events: events.map(auditToReplayEvent),
    });
    out.push({
      meetingId: r.meetingId,
      studentId: r.studentId,
      studentName: r.studentName,
      subtype: r.subtype as ARDSubtype,
      scenarioSlug: (meta.scenarioSlug as string | undefined) ?? null,
      scenarioTitle: (meta.scenarioTitle as string | undefined) ?? null,
      currentState: replay.state,
      trajectoryLength: replay.trajectory.length,
      ignoredCount: replay.ignored.length,
    });
  }
  return out;
}

export interface ArdDetail {
  meetingId: string;
  studentId: string;
  studentName: string;
  subtype: ARDSubtype;
  scenarioSlug: string | null;
  scenarioTitle: string | null;
  participants: MeetingParticipant[];
  specialFactorsConsidered: SpecialFactorsConsidered;
  metadata: Record<string, unknown>;
  noticeSentAt: Date | null;
  recessStartedAt: Date | null;
  recessEndsAt: Date | null;
  forcedImplementationAt: Date | null;
  events: AuditEventRow[];
  currentState: ARDState;
  trajectory: Array<{
    event: string;
    from: ARDState;
    to: ARDState;
    at: string;
    actorPersonId?: string;
  }>;
  ignored: Array<{ at: string; action: string; reason: string }>;
  /** Required roles for *this* meeting's quorum (echoed from meeting metadata). */
  requiredRoles: ARDRequiredRole[];
}

export interface AuditEventRow {
  id: string;
  occurredAt: Date;
  action: string;
  actorPersonId: string | null;
  metadata: Record<string, unknown>;
}

export async function getArdById(
  tenantId: string,
  meetingId: string,
): Promise<ArdDetail | null> {
  const db = getDb();
  const [m] = await db
    .select({
      meetingId: meetings.id,
      studentId: meetings.studentId,
      studentName: students.legalName,
      subtype: meetings.subtype,
      participants: meetings.participants,
      specialFactorsConsidered: meetings.specialFactorsConsidered,
      metadata: meetings.metadata,
      noticeSentAt: meetings.noticeSentAt,
      recessStartedAt: meetings.recessStartedAt,
      recessEndsAt: meetings.recessEndsAt,
      forcedImplementationAt: meetings.forcedImplementationAt,
    })
    .from(meetings)
    .innerJoin(students, eq(students.id, meetings.studentId))
    .where(and(eq(meetings.tenantId, tenantId), eq(meetings.id, meetingId)))
    .limit(1);
  if (!m || !m.subtype) return null;

  const events = await getMeetingAuditEvents(tenantId, meetingId);
  const meta = (m.metadata ?? {}) as Record<string, unknown>;
  const initialContext = meetingInitialContext(m.participants, meta);
  const replay = replayARDLifecycle({
    meetingId,
    subtype: m.subtype as ARDSubtype,
    initialContext,
    events: events.map(auditToReplayEvent),
  });

  return {
    meetingId,
    studentId: m.studentId,
    studentName: m.studentName,
    subtype: m.subtype as ARDSubtype,
    scenarioSlug: (meta.scenarioSlug as string | undefined) ?? null,
    scenarioTitle: (meta.scenarioTitle as string | undefined) ?? null,
    participants: m.participants,
    specialFactorsConsidered: m.specialFactorsConsidered,
    metadata: meta,
    noticeSentAt: m.noticeSentAt,
    recessStartedAt: m.recessStartedAt,
    recessEndsAt: m.recessEndsAt,
    forcedImplementationAt: m.forcedImplementationAt,
    events,
    currentState: replay.state,
    trajectory: replay.trajectory,
    ignored: replay.ignored.map((ig) => ({
      at: ig.event.at,
      action: ig.event.action,
      reason: ig.reason,
    })),
    requiredRoles: initialContext.requiredRoles,
  };
}

export async function getMeetingAuditEvents(
  tenantId: string,
  meetingId: string,
): Promise<AuditEventRow[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: auditLogs.id,
      occurredAt: auditLogs.occurredAt,
      action: auditLogs.action,
      actorPersonId: auditLogs.actorPersonId,
      metadata: auditLogs.metadata,
    })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.tenantId, tenantId),
        eq(auditLogs.resourceKind, "meeting"),
        eq(auditLogs.resourceId, meetingId),
      ),
    )
    .orderBy(asc(auditLogs.occurredAt));
  return rows.map((r) => ({
    id: r.id,
    occurredAt: r.occurredAt,
    action: r.action,
    actorPersonId: r.actorPersonId,
    metadata: (r.metadata ?? {}) as Record<string, unknown>,
  }));
}

export async function findMostRecentAuditEvent(
  tenantId: string,
  meetingId: string,
): Promise<AuditEventRow | null> {
  const db = getDb();
  const [row] = await db
    .select({
      id: auditLogs.id,
      occurredAt: auditLogs.occurredAt,
      action: auditLogs.action,
      actorPersonId: auditLogs.actorPersonId,
      metadata: auditLogs.metadata,
    })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.tenantId, tenantId),
        eq(auditLogs.resourceKind, "meeting"),
        eq(auditLogs.resourceId, meetingId),
      ),
    )
    .orderBy(desc(auditLogs.occurredAt))
    .limit(1);
  if (!row) return null;
  return {
    ...row,
    metadata: (row.metadata ?? {}) as Record<string, unknown>,
  };
}

function meetingParticipantsToMachine(
  ps: MeetingParticipant[],
): ARDParticipant[] {
  return ps.map((p) => ({
    personId: p.personId,
    requiredRole: (p.role as ARDRequiredRole | undefined) ?? "other",
    attendedAt: p.confirmedAt,
    signatureAt: p.signatureAt,
    agreement:
      p.agreement === "agreed"
        ? "agree"
        : p.agreement === "disagreed"
          ? "disagree"
          : p.agreement === "agreed_with_exceptions"
            ? "agree_with_exceptions"
            : undefined,
    excused:
      p.excusedAt && p.excusedInputProvided !== undefined
        ? {
            excusedAt: p.excusedAt,
            agreementOnFile: Boolean(p.excusedInputProvided),
          }
        : undefined,
  }));
}

function auditToReplayEvent(row: AuditEventRow): AuditReplayEvent {
  return {
    action: row.action,
    actorPersonId: row.actorPersonId ?? "unknown",
    at: row.occurredAt.toISOString(),
    metadata: row.metadata,
  };
}

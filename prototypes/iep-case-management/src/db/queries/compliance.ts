/**
 * Read-only compliance rollups derived from stored relational + graph state.
 *
 * Each function returns a small typed structure the /compliance page renders
 * via TanStack Table. No writes; no derivations stored back to the DB.
 */

import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  graphEdges,
  iepVersions,
  ieps,
  implementationNotices,
  persons,
  servicePlans,
  serviceSessions,
  students,
} from "@/db/schema";

export interface OverdueIepRow {
  iepId: string;
  iepVersionId: string;
  studentId: string;
  studentName: string;
  effectiveAt: string;
  annualReviewDueAt: string | null;
  daysOverdue: number;
}

export async function listOverdueIeps(
  tenantId: string,
  asOf?: Date,
): Promise<OverdueIepRow[]> {
  const db = getDb();
  const rows = await db
    .select({
      iepId: ieps.id,
      iepVersionId: iepVersions.id,
      studentId: students.id,
      studentName: students.legalName,
      effectiveAt: iepVersions.effectiveAt,
      annualReviewDueAt: ieps.annualReviewDueAt,
      supersededAt: iepVersions.supersededAt,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .innerJoin(students, eq(students.id, ieps.studentId))
    .where(
      and(
        eq(iepVersions.tenantId, tenantId),
        eq(iepVersions.approvalState, "effective"),
        isNull(iepVersions.supersededAt),
      ),
    );

  const now = asOf ?? new Date();
  return rows
    .filter((r) => {
      if (!r.annualReviewDueAt) return false;
      return r.annualReviewDueAt < now;
    })
    .map((r) => ({
      iepId: r.iepId,
      iepVersionId: r.iepVersionId,
      studentId: r.studentId,
      studentName: r.studentName,
      effectiveAt: r.effectiveAt.toISOString(),
      annualReviewDueAt: r.annualReviewDueAt!.toISOString(),
      daysOverdue: Math.floor(
        (now.getTime() - r.annualReviewDueAt!.getTime()) / (86_400_000),
      ),
    }))
    .sort((a, b) => b.daysOverdue - a.daysOverdue);
}

export interface MissingNoticeRow {
  iepVersionId: string;
  studentId: string;
  studentName: string;
  recipientId: string;
  recipientName: string;
  responsibilityRef: string | null;
  // When the most recent (unacknowledged) notice for this (recipient,
  // version) pair was delivered. Null when delivery hasn't happened yet —
  // the obligation exists but the SLA clock hasn't started.
  deliveredAt: Date | null;
}

/**
 * People who MUST_BE_INFORMED_OF an IEP version but whose implementation_notice
 * has not been acknowledged (or doesn't exist).
 */
export async function listMissingNotices(
  tenantId: string,
): Promise<MissingNoticeRow[]> {
  const db = getDb();

  const informEdges = await db
    .select()
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.predicate, "MUST_BE_INFORMED_OF"),
        eq(graphEdges.derived, false),
      ),
    );

  const recipientIds = Array.from(new Set(informEdges.map((e) => e.subjectId)));
  const versionIds = Array.from(new Set(informEdges.map((e) => e.objectId)));
  if (recipientIds.length === 0 || versionIds.length === 0) return [];

  // Fetch all notices for these (recipient, iep_version) pairs in one round-trip.
  const notices = await db
    .select()
    .from(implementationNotices)
    .where(
      and(
        eq(implementationNotices.tenantId, tenantId),
        inArray(implementationNotices.recipientPersonId, recipientIds),
        inArray(implementationNotices.iepVersionId, versionIds),
      ),
    );

  const ackKey = (recipientId: string, versionId: string) =>
    `${recipientId}|${versionId}`;
  const ackedSet = new Set(
    notices
      .filter((n) => n.acknowledgedAt !== null)
      .map((n) => ackKey(n.recipientPersonId, n.iepVersionId)),
  );
  // Most-recent deliveredAt per (recipient, version). When the obligation
  // has no delivered notice yet, the lookup falls through to null and the
  // SLA clock simply hasn't started for that pair.
  const deliveredAtMap = new Map<string, Date>();
  for (const n of notices) {
    if (!n.deliveredAt) continue;
    const key = ackKey(n.recipientPersonId, n.iepVersionId);
    const prior = deliveredAtMap.get(key);
    if (!prior || n.deliveredAt > prior) {
      deliveredAtMap.set(key, n.deliveredAt);
    }
  }

  // Hydrate person + student names.
  const personRows = await db
    .select()
    .from(persons)
    .where(
      and(
        eq(persons.tenantId, tenantId),
        inArray(persons.id, recipientIds),
      ),
    );
  const personById = new Map(personRows.map((p) => [p.id, p.displayName]));

  const versionRows = await db
    .select({
      id: iepVersions.id,
      iepId: iepVersions.iepId,
      studentId: ieps.studentId,
      studentName: students.legalName,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .innerJoin(students, eq(students.id, ieps.studentId))
    .where(
      and(
        eq(iepVersions.tenantId, tenantId),
        inArray(iepVersions.id, versionIds),
      ),
    );
  const versionById = new Map(versionRows.map((v) => [v.id, v]));

  return informEdges
    .filter((e) => !ackedSet.has(ackKey(e.subjectId, e.objectId)))
    .map((e) => {
      const v = versionById.get(e.objectId);
      return {
        iepVersionId: e.objectId,
        studentId: v?.studentId ?? "",
        studentName: v?.studentName ?? "(unknown)",
        recipientId: e.subjectId,
        recipientName: personById.get(e.subjectId) ?? "(unknown)",
        responsibilityRef: e.sourceRef ?? null,
        deliveredAt: deliveredAtMap.get(ackKey(e.subjectId, e.objectId)) ?? null,
      };
    });
}

export interface ZeroSessionServiceRow {
  serviceId: string;
  studentId: string;
  studentName: string;
  serviceType: string;
  minutesPlanned: number | null;
}

/** Active services whose service_session count is zero. */
export async function listServicesWithZeroSessions(
  tenantId: string,
): Promise<ZeroSessionServiceRow[]> {
  const db = getDb();
  const rows = await db
    .select({
      serviceId: servicePlans.id,
      studentId: ieps.studentId,
      studentName: students.legalName,
      serviceType: servicePlans.serviceType,
      minutesPlanned: servicePlans.minutes,
      sessionCount: sql<number>`COUNT(${serviceSessions.id})`.as("session_count"),
    })
    .from(servicePlans)
    .innerJoin(iepVersions, eq(iepVersions.id, servicePlans.iepVersionId))
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .innerJoin(students, eq(students.id, ieps.studentId))
    .leftJoin(
      serviceSessions,
      eq(serviceSessions.serviceId, servicePlans.id),
    )
    .where(
      and(
        eq(servicePlans.tenantId, tenantId),
        eq(iepVersions.approvalState, "effective"),
      ),
    )
    .groupBy(
      servicePlans.id,
      ieps.studentId,
      students.legalName,
      servicePlans.serviceType,
      servicePlans.minutes,
    );

  return rows
    .filter((r) => Number(r.sessionCount) === 0)
    .map((r) => ({
      serviceId: r.serviceId,
      studentId: r.studentId,
      studentName: r.studentName,
      serviceType: r.serviceType,
      minutesPlanned: r.minutesPlanned,
    }));
}

export interface ComplianceSummary {
  overdueIepCount: number;
  missingNoticeCount: number;
  zeroSessionServiceCount: number;
  totalActiveIeps: number;
  totalStudents: number;
}

export async function summarizeCompliance(
  tenantId: string,
): Promise<ComplianceSummary> {
  const db = getDb();
  const [overdue, missing, zero] = await Promise.all([
    listOverdueIeps(tenantId),
    listMissingNotices(tenantId),
    listServicesWithZeroSessions(tenantId),
  ]);
  const [activeIeps] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(iepVersions)
    .where(
      and(
        eq(iepVersions.tenantId, tenantId),
        eq(iepVersions.approvalState, "effective"),
        isNotNull(iepVersions.effectiveAt),
      ),
    );
  const [studentCount] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(students)
    .where(eq(students.tenantId, tenantId));

  return {
    overdueIepCount: overdue.length,
    missingNoticeCount: missing.length,
    zeroSessionServiceCount: zero.length,
    totalActiveIeps: Number(activeIeps?.count ?? 0),
    totalStudents: Number(studentCount?.count ?? 0),
  };
}

import "server-only";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  goals,
  ieps,
  iepVersions,
  progressReports,
  servicePlans,
  students,
  supportObligations,
} from "@/db/schema";

export interface AdminIepRow {
  versionId: string;
  iepId: string;
  versionNumber: number;
  approvalState: string;
  effectiveAt: Date;
  supersededAt: Date | null;
  studentId: string;
  studentName: string;
  annualReviewDueAt: Date | null;
}

export async function listAdminIeps(
  tenantId: string,
  opts: {
    page?: number;
    pageSize?: number;
    sort?: string;
    dir?: "asc" | "desc";
    q?: string;
  } = {},
): Promise<{ rows: AdminIepRow[]; total: number }> {
  const db = getDb();
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.max(1, Math.min(200, opts.pageSize ?? 50));
  const offset = (page - 1) * pageSize;

  const orderCol =
    opts.sort === "approval_state"
      ? iepVersions.approvalState
      : opts.sort === "version"
        ? iepVersions.versionNumber
        : iepVersions.effectiveAt;
  const orderBy = (opts.dir ?? "desc") === "asc" ? asc(orderCol) : desc(orderCol);

  const baseRows = await db
    .select({
      versionId: iepVersions.id,
      iepId: iepVersions.iepId,
      versionNumber: iepVersions.versionNumber,
      approvalState: iepVersions.approvalState,
      effectiveAt: iepVersions.effectiveAt,
      supersededAt: iepVersions.supersededAt,
      studentId: ieps.studentId,
      studentName: students.legalName,
      preferredName: students.preferredName,
      annualReviewDueAt: ieps.annualReviewDueAt,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .innerJoin(students, eq(students.id, ieps.studentId))
    .where(eq(iepVersions.tenantId, tenantId))
    .orderBy(orderBy)
    .limit(pageSize)
    .offset(offset);

  const [{ total } = { total: 0 }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(iepVersions)
    .where(eq(iepVersions.tenantId, tenantId));

  return {
    rows: baseRows.map((r) => ({
      versionId: r.versionId,
      iepId: r.iepId,
      versionNumber: r.versionNumber,
      approvalState: r.approvalState,
      effectiveAt: r.effectiveAt,
      supersededAt: r.supersededAt,
      studentId: r.studentId,
      studentName: r.preferredName ?? r.studentName,
      annualReviewDueAt: r.annualReviewDueAt,
    })),
    total: Number(total ?? 0),
  };
}

export interface AdminIepGoal {
  id: string;
  domain: string;
  statement: string;
  baseline: string | null;
  target: string | null;
  measurementMethod: string | null;
  promptLevel: string | null;
}

export interface AdminIepService {
  id: string;
  serviceType: string;
  providerKind: string | null;
  minutes: number | null;
  frequency: string | null;
  location: string | null;
  startAt: Date | null;
  endAt: Date | null;
}

export interface AdminIepSupport {
  id: string;
  supportType: string;
  description: string;
  settingScope: string | null;
  frequency: string | null;
}

export interface AdminIepProgressReport {
  id: string;
  windowStart: Date;
  windowEnd: Date;
  status: string;
  draftedByPersonId: string | null;
  finalizedAt: Date | null;
  deliveredAt: Date | null;
}

export interface AdminIepDetail {
  versionId: string;
  iepId: string;
  versionNumber: number;
  approvalState: string;
  effectiveAt: Date;
  supersededAt: Date | null;
  implementationEffectiveAt: Date | null;
  studentId: string;
  studentName: string;
  studentLegalName: string;
  summary: string | null;
  metadata: Record<string, unknown>;
  annualReviewDueAt: Date | null;
  createdAt: Date;
  goals: AdminIepGoal[];
  services: AdminIepService[];
  supports: AdminIepSupport[];
  progressReports: AdminIepProgressReport[];
  /** All versions of the parent IEP, for navigation. */
  siblingVersions: Array<{
    versionId: string;
    versionNumber: number;
    approvalState: string;
    effectiveAt: Date;
    supersededAt: Date | null;
  }>;
}

export async function getAdminIep(
  tenantId: string,
  versionId: string,
): Promise<AdminIepDetail | null> {
  const db = getDb();
  const [head] = await db
    .select({
      versionId: iepVersions.id,
      iepId: iepVersions.iepId,
      versionNumber: iepVersions.versionNumber,
      approvalState: iepVersions.approvalState,
      effectiveAt: iepVersions.effectiveAt,
      supersededAt: iepVersions.supersededAt,
      implementationEffectiveAt: iepVersions.implementationEffectiveAt,
      summary: iepVersions.summary,
      metadata: iepVersions.metadata,
      createdAt: iepVersions.createdAt,
      studentId: ieps.studentId,
      studentLegalName: students.legalName,
      preferredName: students.preferredName,
      annualReviewDueAt: ieps.annualReviewDueAt,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .innerJoin(students, eq(students.id, ieps.studentId))
    .where(and(eq(iepVersions.tenantId, tenantId), eq(iepVersions.id, versionId)))
    .limit(1);
  if (!head) return null;

  const [goalRows, serviceRows, supportRows, prRows, sibRows] = await Promise.all([
    db
      .select()
      .from(goals)
      .where(and(eq(goals.tenantId, tenantId), eq(goals.iepVersionId, versionId))),
    db
      .select()
      .from(servicePlans)
      .where(
        and(eq(servicePlans.tenantId, tenantId), eq(servicePlans.iepVersionId, versionId)),
      ),
    db
      .select()
      .from(supportObligations)
      .where(
        and(
          eq(supportObligations.tenantId, tenantId),
          eq(supportObligations.iepVersionId, versionId),
        ),
      ),
    db
      .select()
      .from(progressReports)
      .where(
        and(
          eq(progressReports.tenantId, tenantId),
          eq(progressReports.iepVersionId, versionId),
        ),
      )
      .orderBy(desc(progressReports.windowEnd)),
    db
      .select({
        versionId: iepVersions.id,
        versionNumber: iepVersions.versionNumber,
        approvalState: iepVersions.approvalState,
        effectiveAt: iepVersions.effectiveAt,
        supersededAt: iepVersions.supersededAt,
      })
      .from(iepVersions)
      .where(
        and(
          eq(iepVersions.tenantId, tenantId),
          eq(iepVersions.iepId, head.iepId),
        ),
      )
      .orderBy(desc(iepVersions.versionNumber)),
  ]);

  void inArray;
  void isNull;

  return {
    versionId: head.versionId,
    iepId: head.iepId,
    versionNumber: head.versionNumber,
    approvalState: head.approvalState,
    effectiveAt: head.effectiveAt,
    supersededAt: head.supersededAt,
    implementationEffectiveAt: head.implementationEffectiveAt,
    studentId: head.studentId,
    studentName: head.preferredName ?? head.studentLegalName,
    studentLegalName: head.studentLegalName,
    summary: head.summary,
    metadata: (head.metadata ?? {}) as Record<string, unknown>,
    annualReviewDueAt: head.annualReviewDueAt,
    createdAt: head.createdAt,
    goals: goalRows.map((g) => ({
      id: g.id,
      domain: g.domain,
      statement: g.statement,
      baseline: g.baseline,
      target: g.target,
      measurementMethod: g.measurementMethod,
      promptLevel: g.promptLevel,
    })),
    services: serviceRows.map((s) => ({
      id: s.id,
      serviceType: s.serviceType,
      providerKind: s.providerKind,
      minutes: s.minutes,
      frequency: s.frequency,
      location: s.location,
      startAt: s.startAt,
      endAt: s.endAt,
    })),
    supports: supportRows.map((s) => ({
      id: s.id,
      supportType: s.supportType,
      description: s.description,
      settingScope: s.settingScope,
      frequency: s.frequency,
    })),
    progressReports: prRows.map((p) => ({
      id: p.id,
      windowStart: p.windowStart,
      windowEnd: p.windowEnd,
      status: p.status,
      draftedByPersonId: p.draftedByPersonId,
      finalizedAt: p.finalizedAt,
      deliveredAt: p.deliveredAt,
    })),
    siblingVersions: sibRows,
  };
}

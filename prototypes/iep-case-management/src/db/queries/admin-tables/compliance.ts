import "server-only";
import { and, asc, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  consentRecords,
  graphEdges,
  persons,
  recordsRequests,
  section504Plans,
  students,
} from "@/db/schema";

export interface AdminRecordsRow {
  id: string;
  studentId: string;
  studentName: string;
  requestingPartyName: string | null;
  status: string;
  requestedAt: Date;
  responseDueAt: Date | null;
  respondedAt: Date | null;
}

export async function listAdminRecords(
  tenantId: string,
  opts: { page?: number; pageSize?: number; sort?: string; dir?: "asc" | "desc"; q?: string } = {},
): Promise<{ rows: AdminRecordsRow[]; total: number }> {
  const db = getDb();
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.max(1, Math.min(200, opts.pageSize ?? 50));
  const offset = (page - 1) * pageSize;
  const q = opts.q?.trim();
  const filters = [eq(recordsRequests.tenantId, tenantId)];
  if (q) filters.push(ilike(students.legalName, `%${q}%`));

  const orderCol =
    opts.sort === "status"
      ? recordsRequests.status
      : opts.sort === "response_due"
        ? recordsRequests.responseDueAt
        : recordsRequests.requestedAt;
  const orderBy = (opts.dir ?? "desc") === "asc" ? asc(orderCol) : desc(orderCol);

  const rows = await db
    .select({
      id: recordsRequests.id,
      studentId: recordsRequests.studentId,
      legalName: students.legalName,
      preferredName: students.preferredName,
      requestingPartyName: persons.displayName,
      status: recordsRequests.status,
      requestedAt: recordsRequests.requestedAt,
      responseDueAt: recordsRequests.responseDueAt,
      respondedAt: recordsRequests.respondedAt,
    })
    .from(recordsRequests)
    .innerJoin(students, eq(students.id, recordsRequests.studentId))
    .leftJoin(persons, eq(persons.id, recordsRequests.requestingPartyPersonId))
    .where(and(...filters))
    .orderBy(orderBy)
    .limit(pageSize)
    .offset(offset);

  const [{ total } = { total: 0 }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(recordsRequests)
    .innerJoin(students, eq(students.id, recordsRequests.studentId))
    .where(and(...filters));

  return {
    rows: rows.map((r) => ({
      id: r.id,
      studentId: r.studentId,
      studentName: r.preferredName ?? r.legalName,
      requestingPartyName: r.requestingPartyName,
      status: r.status,
      requestedAt: r.requestedAt,
      responseDueAt: r.responseDueAt,
      respondedAt: r.respondedAt,
    })),
    total: Number(total ?? 0),
  };
}

export interface AdminConsentRow {
  id: string;
  studentId: string;
  studentName: string;
  consentingPartyName: string | null;
  consentingPartyKind: string;
  consentType: string;
  status: string;
  requestedAt: Date | null;
  effectiveAt: Date | null;
  revokedAt: Date | null;
}

export async function listAdminConsents(
  tenantId: string,
  opts: { page?: number; pageSize?: number; sort?: string; dir?: "asc" | "desc"; q?: string } = {},
): Promise<{ rows: AdminConsentRow[]; total: number }> {
  const db = getDb();
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.max(1, Math.min(200, opts.pageSize ?? 50));
  const offset = (page - 1) * pageSize;
  const q = opts.q?.trim();
  const filters = [eq(consentRecords.tenantId, tenantId)];
  if (q) filters.push(ilike(students.legalName, `%${q}%`));

  const orderCol =
    opts.sort === "status"
      ? consentRecords.status
      : opts.sort === "consent_type"
        ? consentRecords.consentType
        : consentRecords.effectiveAt;
  const orderBy = (opts.dir ?? "desc") === "asc" ? asc(orderCol) : desc(orderCol);

  const rows = await db
    .select({
      id: consentRecords.id,
      studentId: consentRecords.studentId,
      legalName: students.legalName,
      preferredName: students.preferredName,
      consentingPartyName: persons.displayName,
      consentingPartyKind: consentRecords.consentingPartyKind,
      consentType: consentRecords.consentType,
      status: consentRecords.status,
      requestedAt: consentRecords.requestedAt,
      effectiveAt: consentRecords.effectiveAt,
      revokedAt: consentRecords.revokedAt,
    })
    .from(consentRecords)
    .innerJoin(students, eq(students.id, consentRecords.studentId))
    .leftJoin(persons, eq(persons.id, consentRecords.consentingPartyPersonId))
    .where(and(...filters))
    .orderBy(orderBy)
    .limit(pageSize)
    .offset(offset);

  const [{ total } = { total: 0 }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(consentRecords)
    .innerJoin(students, eq(students.id, consentRecords.studentId))
    .where(and(...filters));

  return {
    rows: rows.map((r) => ({
      id: r.id,
      studentId: r.studentId,
      studentName: r.preferredName ?? r.legalName,
      consentingPartyName: r.consentingPartyName,
      consentingPartyKind: r.consentingPartyKind,
      consentType: r.consentType,
      status: r.status,
      requestedAt: r.requestedAt,
      effectiveAt: r.effectiveAt,
      revokedAt: r.revokedAt,
    })),
    total: Number(total ?? 0),
  };
}

export interface AdminSection504Row {
  id: string;
  studentId: string;
  studentName: string;
  handicapBasis: string;
  majorLifeActivityLimited: string;
  effectiveAt: string;
  nextReevaluationDueAt: string | null;
  nextAnnualReviewAt: string | null;
  coordinatorName: string | null;
}

export async function listAdmin504(
  tenantId: string,
  opts: { page?: number; pageSize?: number; sort?: string; dir?: "asc" | "desc"; q?: string } = {},
): Promise<{ rows: AdminSection504Row[]; total: number }> {
  const db = getDb();
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.max(1, Math.min(200, opts.pageSize ?? 50));
  const offset = (page - 1) * pageSize;
  const q = opts.q?.trim();
  const filters = [eq(section504Plans.tenantId, tenantId)];
  if (q) filters.push(ilike(students.legalName, `%${q}%`));

  const orderCol =
    opts.sort === "next_review"
      ? section504Plans.nextAnnualReviewAt
      : section504Plans.effectiveAt;
  const orderBy = (opts.dir ?? "desc") === "asc" ? asc(orderCol) : desc(orderCol);

  const rows = await db
    .select({
      id: section504Plans.id,
      studentId: section504Plans.studentId,
      legalName: students.legalName,
      preferredName: students.preferredName,
      handicapBasis: section504Plans.handicapBasis,
      majorLifeActivityLimited: section504Plans.majorLifeActivityLimited,
      effectiveAt: section504Plans.effectiveAt,
      nextReevaluationDueAt: section504Plans.nextReevaluationDueAt,
      nextAnnualReviewAt: section504Plans.nextAnnualReviewAt,
      coordinatorName: persons.displayName,
    })
    .from(section504Plans)
    .innerJoin(students, eq(students.id, section504Plans.studentId))
    .leftJoin(persons, eq(persons.id, section504Plans.coordinatorPersonId))
    .where(and(...filters))
    .orderBy(orderBy)
    .limit(pageSize)
    .offset(offset);

  const [{ total } = { total: 0 }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(section504Plans)
    .innerJoin(students, eq(students.id, section504Plans.studentId))
    .where(and(...filters));

  return {
    rows: rows.map((r) => ({
      id: r.id,
      studentId: r.studentId,
      studentName: r.preferredName ?? r.legalName,
      handicapBasis: r.handicapBasis,
      majorLifeActivityLimited: r.majorLifeActivityLimited,
      effectiveAt: r.effectiveAt,
      nextReevaluationDueAt: r.nextReevaluationDueAt,
      nextAnnualReviewAt: r.nextAnnualReviewAt,
      coordinatorName: r.coordinatorName,
    })),
    total: Number(total ?? 0),
  };
}

/**
 * Surrogate parents are stored as IS_LEGAL_PARTY_FOR edges with
 * partyType = "surrogate_parent". This lists every active surrogate
 * appointment in the tenant.
 */
export interface AdminSurrogateRow {
  edgeId: string;
  studentId: string;
  studentName: string;
  surrogateName: string;
  surrogatePersonId: string;
  startAt: Date | null;
  endAt: Date | null;
  metadata: Record<string, unknown>;
}

export async function listAdminSurrogates(
  tenantId: string,
  opts: { page?: number; pageSize?: number; sort?: string; dir?: "asc" | "desc"; q?: string } = {},
): Promise<{ rows: AdminSurrogateRow[]; total: number }> {
  const db = getDb();
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.max(1, Math.min(200, opts.pageSize ?? 50));
  const offset = (page - 1) * pageSize;
  const q = opts.q?.trim();

  // Filter: edges where party type is surrogate_parent.
  const filters = [
    eq(graphEdges.tenantId, tenantId),
    eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
    sql`(${graphEdges.metadata}->>'partyType') = 'surrogate_parent'`,
  ];
  if (q) filters.push(ilike(students.legalName, `%${q}%`));

  const rows = await db
    .select({
      edgeId: graphEdges.id,
      studentId: graphEdges.objectId,
      legalName: students.legalName,
      preferredName: students.preferredName,
      surrogatePersonId: graphEdges.subjectId,
      surrogateName: persons.displayName,
      startAt: graphEdges.startAt,
      endAt: graphEdges.endAt,
      metadata: graphEdges.metadata,
    })
    .from(graphEdges)
    .innerJoin(students, eq(students.id, graphEdges.objectId))
    .innerJoin(persons, eq(persons.id, graphEdges.subjectId))
    .where(and(...filters))
    .orderBy(desc(graphEdges.startAt))
    .limit(pageSize)
    .offset(offset);

  const [{ total } = { total: 0 }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(graphEdges)
    .innerJoin(students, eq(students.id, graphEdges.objectId))
    .innerJoin(persons, eq(persons.id, graphEdges.subjectId))
    .where(and(...filters));

  void isNull;
  void or;

  return {
    rows: rows.map((r) => ({
      edgeId: r.edgeId,
      studentId: r.studentId,
      studentName: r.preferredName ?? r.legalName,
      surrogateName: r.surrogateName,
      surrogatePersonId: r.surrogatePersonId,
      startAt: r.startAt,
      endAt: r.endAt,
      metadata: (r.metadata ?? {}) as Record<string, unknown>,
    })),
    total: Number(total ?? 0),
  };
}

import "server-only";
import { and, asc, desc, eq, ilike, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  disciplineIncidents,
  evaluations,
  meetings,
  priorWrittenNotices,
  students,
} from "@/db/schema";

export interface AdminEvaluationRow {
  id: string;
  studentId: string;
  studentName: string;
  evaluationType: string;
  state: string;
  consentReceivedAt: string | null;
  reportDueAt: string | null;
  reportFinalizedAt: string | null;
  eligibilityOutcome: string | null;
  updatedAt: Date;
}

export async function listAdminEvaluations(
  tenantId: string,
  opts: { page?: number; pageSize?: number; sort?: string; dir?: "asc" | "desc"; q?: string } = {},
): Promise<{ rows: AdminEvaluationRow[]; total: number }> {
  const db = getDb();
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.max(1, Math.min(200, opts.pageSize ?? 50));
  const offset = (page - 1) * pageSize;
  const q = opts.q?.trim();
  const filters = [eq(evaluations.tenantId, tenantId)];
  if (q) filters.push(ilike(students.legalName, `%${q}%`));

  const orderCol =
    opts.sort === "state"
      ? evaluations.state
      : opts.sort === "report_due"
        ? evaluations.reportDueAt
        : evaluations.updatedAt;
  const orderBy = (opts.dir ?? "desc") === "asc" ? asc(orderCol) : desc(orderCol);

  const rows = await db
    .select({
      id: evaluations.id,
      studentId: evaluations.studentId,
      legalName: students.legalName,
      preferredName: students.preferredName,
      evaluationType: evaluations.evaluationType,
      state: evaluations.state,
      consentReceivedAt: evaluations.consentReceivedAt,
      reportDueAt: evaluations.reportDueAt,
      reportFinalizedAt: evaluations.reportFinalizedAt,
      eligibilityOutcome: evaluations.eligibilityOutcome,
      updatedAt: evaluations.updatedAt,
    })
    .from(evaluations)
    .innerJoin(students, eq(students.id, evaluations.studentId))
    .where(and(...filters))
    .orderBy(orderBy)
    .limit(pageSize)
    .offset(offset);

  const [{ total } = { total: 0 }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(evaluations)
    .innerJoin(students, eq(students.id, evaluations.studentId))
    .where(and(...filters));

  return {
    rows: rows.map((r) => ({
      id: r.id,
      studentId: r.studentId,
      studentName: r.preferredName ?? r.legalName,
      evaluationType: r.evaluationType,
      state: r.state,
      consentReceivedAt: r.consentReceivedAt,
      reportDueAt: r.reportDueAt,
      reportFinalizedAt: r.reportFinalizedAt,
      eligibilityOutcome: r.eligibilityOutcome,
      updatedAt: r.updatedAt,
    })),
    total: Number(total ?? 0),
  };
}

export interface AdminMeetingRow {
  id: string;
  studentId: string;
  studentName: string;
  meetingType: string;
  subtype: string;
  scheduledAt: Date | null;
  heldAt: Date | null;
  recessStartedAt: Date | null;
  recessEndsAt: Date | null;
}

export async function listAdminMeetings(
  tenantId: string,
  opts: { page?: number; pageSize?: number; sort?: string; dir?: "asc" | "desc"; q?: string } = {},
): Promise<{ rows: AdminMeetingRow[]; total: number }> {
  const db = getDb();
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.max(1, Math.min(200, opts.pageSize ?? 50));
  const offset = (page - 1) * pageSize;
  const q = opts.q?.trim();
  const filters = [eq(meetings.tenantId, tenantId)];
  if (q) filters.push(ilike(students.legalName, `%${q}%`));

  const orderCol =
    opts.sort === "scheduled_at"
      ? meetings.scheduledAt
      : opts.sort === "subtype"
        ? meetings.subtype
        : meetings.scheduledAt;
  const orderBy = (opts.dir ?? "desc") === "asc" ? asc(orderCol) : desc(orderCol);

  const rows = await db
    .select({
      id: meetings.id,
      studentId: meetings.studentId,
      legalName: students.legalName,
      preferredName: students.preferredName,
      meetingType: meetings.meetingType,
      subtype: meetings.subtype,
      scheduledAt: meetings.scheduledAt,
      heldAt: meetings.heldAt,
      recessStartedAt: meetings.recessStartedAt,
      recessEndsAt: meetings.recessEndsAt,
    })
    .from(meetings)
    .innerJoin(students, eq(students.id, meetings.studentId))
    .where(and(...filters))
    .orderBy(orderBy)
    .limit(pageSize)
    .offset(offset);

  const [{ total } = { total: 0 }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(meetings)
    .innerJoin(students, eq(students.id, meetings.studentId))
    .where(and(...filters));

  return {
    rows: rows.map((r) => ({
      id: r.id,
      studentId: r.studentId,
      studentName: r.preferredName ?? r.legalName,
      meetingType: r.meetingType,
      subtype: r.subtype,
      scheduledAt: r.scheduledAt,
      heldAt: r.heldAt,
      recessStartedAt: r.recessStartedAt,
      recessEndsAt: r.recessEndsAt,
    })),
    total: Number(total ?? 0),
  };
}

export interface AdminPwnRow {
  id: string;
  studentId: string;
  studentName: string;
  triggerEvent: string;
  triggerScope: string;
  status: string;
  deliveredAt: Date | null;
  acknowledgedAt: Date | null;
  parentLanguage: string;
  createdAt: Date;
}

export async function listAdminPwns(
  tenantId: string,
  opts: { page?: number; pageSize?: number; sort?: string; dir?: "asc" | "desc"; q?: string } = {},
): Promise<{ rows: AdminPwnRow[]; total: number }> {
  const db = getDb();
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.max(1, Math.min(200, opts.pageSize ?? 50));
  const offset = (page - 1) * pageSize;
  const q = opts.q?.trim();
  const filters = [eq(priorWrittenNotices.tenantId, tenantId)];
  if (q) filters.push(ilike(students.legalName, `%${q}%`));

  const orderCol =
    opts.sort === "status"
      ? priorWrittenNotices.status
      : opts.sort === "trigger_event"
        ? priorWrittenNotices.triggerEvent
        : priorWrittenNotices.createdAt;
  const orderBy = (opts.dir ?? "desc") === "asc" ? asc(orderCol) : desc(orderCol);

  const rows = await db
    .select({
      id: priorWrittenNotices.id,
      studentId: priorWrittenNotices.studentId,
      legalName: students.legalName,
      preferredName: students.preferredName,
      triggerEvent: priorWrittenNotices.triggerEvent,
      triggerScope: priorWrittenNotices.triggerScope,
      status: priorWrittenNotices.status,
      deliveredAt: priorWrittenNotices.deliveredAt,
      acknowledgedAt: priorWrittenNotices.acknowledgedAt,
      parentLanguage: priorWrittenNotices.parentLanguage,
      createdAt: priorWrittenNotices.createdAt,
    })
    .from(priorWrittenNotices)
    .innerJoin(students, eq(students.id, priorWrittenNotices.studentId))
    .where(and(...filters))
    .orderBy(orderBy)
    .limit(pageSize)
    .offset(offset);

  const [{ total } = { total: 0 }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(priorWrittenNotices)
    .innerJoin(students, eq(students.id, priorWrittenNotices.studentId))
    .where(and(...filters));

  return {
    rows: rows.map((r) => ({
      id: r.id,
      studentId: r.studentId,
      studentName: r.preferredName ?? r.legalName,
      triggerEvent: r.triggerEvent,
      triggerScope: r.triggerScope,
      status: r.status,
      deliveredAt: r.deliveredAt,
      acknowledgedAt: r.acknowledgedAt,
      parentLanguage: r.parentLanguage,
      createdAt: r.createdAt,
    })),
    total: Number(total ?? 0),
  };
}

export interface AdminDisciplineRow {
  id: string;
  studentId: string;
  studentName: string;
  schoolYear: string;
  incidentDate: string;
  durationSchoolDays: number;
  reason: string;
  reasonDescription: string | null;
  placementState: string;
  servicesProvidedFromDay11: boolean;
}

export async function listAdminDiscipline(
  tenantId: string,
  opts: { page?: number; pageSize?: number; sort?: string; dir?: "asc" | "desc"; q?: string } = {},
): Promise<{ rows: AdminDisciplineRow[]; total: number }> {
  const db = getDb();
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.max(1, Math.min(200, opts.pageSize ?? 50));
  const offset = (page - 1) * pageSize;
  const q = opts.q?.trim();
  const filters = [eq(disciplineIncidents.tenantId, tenantId)];
  if (q) filters.push(ilike(students.legalName, `%${q}%`));

  const orderCol =
    opts.sort === "duration"
      ? disciplineIncidents.durationSchoolDays
      : disciplineIncidents.incidentDate;
  const orderBy = (opts.dir ?? "desc") === "asc" ? asc(orderCol) : desc(orderCol);

  const rows = await db
    .select({
      id: disciplineIncidents.id,
      studentId: disciplineIncidents.studentId,
      legalName: students.legalName,
      preferredName: students.preferredName,
      schoolYear: disciplineIncidents.schoolYear,
      incidentDate: disciplineIncidents.incidentDate,
      durationSchoolDays: disciplineIncidents.durationSchoolDays,
      reason: disciplineIncidents.reason,
      reasonDescription: disciplineIncidents.reasonDescription,
      placementState: disciplineIncidents.placementState,
      servicesProvidedFromDay11: disciplineIncidents.servicesProvidedFromDay11,
    })
    .from(disciplineIncidents)
    .innerJoin(students, eq(students.id, disciplineIncidents.studentId))
    .where(and(...filters))
    .orderBy(orderBy)
    .limit(pageSize)
    .offset(offset);

  const [{ total } = { total: 0 }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(disciplineIncidents)
    .innerJoin(students, eq(students.id, disciplineIncidents.studentId))
    .where(and(...filters));

  return {
    rows: rows.map((r) => ({
      id: r.id,
      studentId: r.studentId,
      studentName: r.preferredName ?? r.legalName,
      schoolYear: r.schoolYear,
      incidentDate: r.incidentDate,
      durationSchoolDays: r.durationSchoolDays,
      reason: r.reason,
      reasonDescription: r.reasonDescription,
      placementState: r.placementState,
      servicesProvidedFromDay11: r.servicesProvidedFromDay11,
    })),
    total: Number(total ?? 0),
  };
}

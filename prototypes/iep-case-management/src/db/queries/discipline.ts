import { and, asc, desc, eq, gte } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  disciplineIncidents,
  iaesPlacements,
  manifestationDeterminations,
  meetings,
  orgUnits,
  restraintIncidents,
  students,
} from "@/db/schema";

export interface MdrDetail {
  id: string;
  studentId: string;
  studentLegalName: string;
  studentPreferredName: string | null;
  gradeLevel: string | null;
  schoolName: string | null;
  primaryLanguage: string;
  meetingId: string | null;
  meetingScheduledAt: Date | null;
  placementChangeDecisionAt: string;
  deadlineAt: string;
  heldAt: string | null;
  outcome: "pending" | "yes_manifestation" | "no_manifestation";
  rationale: string | null;
  fbaConducted: boolean;
  bipReviewed: boolean;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export async function getMdrById(
  tenantId: string,
  mdrId: string,
): Promise<MdrDetail | null> {
  const db = getDb();
  const [row] = await db
    .select({
      id: manifestationDeterminations.id,
      studentId: manifestationDeterminations.studentId,
      studentLegalName: students.legalName,
      studentPreferredName: students.preferredName,
      gradeLevel: students.gradeLevel,
      schoolName: orgUnits.name,
      primaryLanguage: students.primaryLanguage,
      meetingId: manifestationDeterminations.meetingId,
      meetingScheduledAt: meetings.scheduledAt,
      placementChangeDecisionAt:
        manifestationDeterminations.placementChangeDecisionAt,
      deadlineAt: manifestationDeterminations.deadlineAt,
      heldAt: manifestationDeterminations.heldAt,
      outcome: manifestationDeterminations.outcome,
      rationale: manifestationDeterminations.rationale,
      fbaConducted: manifestationDeterminations.fbaConducted,
      bipReviewed: manifestationDeterminations.bipReviewed,
      metadata: manifestationDeterminations.metadata,
      createdAt: manifestationDeterminations.createdAt,
    })
    .from(manifestationDeterminations)
    .innerJoin(
      students,
      eq(students.id, manifestationDeterminations.studentId),
    )
    .leftJoin(orgUnits, eq(orgUnits.id, students.primarySchoolId))
    .leftJoin(meetings, eq(meetings.id, manifestationDeterminations.meetingId))
    .where(
      and(
        eq(manifestationDeterminations.tenantId, tenantId),
        eq(manifestationDeterminations.id, mdrId),
      ),
    )
    .limit(1);
  return row ?? null;
}

export interface MdrIncidentRow {
  id: string;
  incidentDate: string;
  durationSchoolDays: number;
  reason: string;
  reasonDescription: string | null;
  placementState: string;
  similarBehaviorFlag: boolean;
  similarCircumstancesFlag: boolean;
  servicesProvidedFromDay11: boolean;
}

export async function listIncidentsForStudent(
  tenantId: string,
  studentId: string,
  schoolYear?: string,
): Promise<MdrIncidentRow[]> {
  const db = getDb();
  const where = schoolYear
    ? and(
        eq(disciplineIncidents.tenantId, tenantId),
        eq(disciplineIncidents.studentId, studentId),
        eq(disciplineIncidents.schoolYear, schoolYear),
      )
    : and(
        eq(disciplineIncidents.tenantId, tenantId),
        eq(disciplineIncidents.studentId, studentId),
      );
  const rows = await db
    .select({
      id: disciplineIncidents.id,
      incidentDate: disciplineIncidents.incidentDate,
      durationSchoolDays: disciplineIncidents.durationSchoolDays,
      reason: disciplineIncidents.reason,
      reasonDescription: disciplineIncidents.reasonDescription,
      placementState: disciplineIncidents.placementState,
      similarBehaviorFlag: disciplineIncidents.similarBehaviorFlag,
      similarCircumstancesFlag: disciplineIncidents.similarCircumstancesFlag,
      servicesProvidedFromDay11: disciplineIncidents.servicesProvidedFromDay11,
    })
    .from(disciplineIncidents)
    .where(where)
    .orderBy(desc(disciplineIncidents.incidentDate));
  return rows;
}

export interface PendingMdrRow {
  id: string;
  studentId: string;
  studentName: string;
  placementChangeDecisionAt: string;
  deadlineAt: string;
}

export async function listPendingMdrs(
  tenantId: string,
): Promise<PendingMdrRow[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: manifestationDeterminations.id,
      studentId: manifestationDeterminations.studentId,
      studentName: students.legalName,
      placementChangeDecisionAt:
        manifestationDeterminations.placementChangeDecisionAt,
      deadlineAt: manifestationDeterminations.deadlineAt,
    })
    .from(manifestationDeterminations)
    .innerJoin(
      students,
      eq(students.id, manifestationDeterminations.studentId),
    )
    .where(
      and(
        eq(manifestationDeterminations.tenantId, tenantId),
        eq(manifestationDeterminations.outcome, "pending"),
      ),
    )
    .orderBy(asc(manifestationDeterminations.deadlineAt));
  return rows;
}

export interface ActiveIaesRow {
  id: string;
  studentId: string;
  studentName: string;
  specialCircumstance: string;
  startDate: string;
  endDate: string;
  actualEndDate: string | null;
  stayPutActive: boolean;
  appealFiledAt: string | null;
}

export async function listActiveIaesPlacements(
  tenantId: string,
  asOf: Date,
): Promise<ActiveIaesRow[]> {
  const db = getDb();
  const todayIso = toIsoDate(asOf);
  const rows = await db
    .select({
      id: iaesPlacements.id,
      studentId: iaesPlacements.studentId,
      studentName: students.legalName,
      specialCircumstance: iaesPlacements.specialCircumstance,
      startDate: iaesPlacements.startDate,
      endDate: iaesPlacements.endDate,
      actualEndDate: iaesPlacements.actualEndDate,
      stayPutActive: iaesPlacements.stayPutActive,
      appealFiledAt: iaesPlacements.appealFiledAt,
    })
    .from(iaesPlacements)
    .innerJoin(students, eq(students.id, iaesPlacements.studentId))
    .where(eq(iaesPlacements.tenantId, tenantId))
    .orderBy(asc(iaesPlacements.endDate));
  return rows.filter(
    (r) =>
      r.actualEndDate == null && r.endDate >= todayIso && r.startDate <= todayIso,
  );
}

export interface RecentRestraintRow {
  id: string;
  studentId: string;
  studentName: string;
  occurredAt: Date;
  description: string;
  parentNotifiedAt: Date | null;
  teaFormatDocumented: boolean;
  teaFormatDocumentedAt: Date | null;
}

export async function listRecentRestraints(
  tenantId: string,
  asOf: Date,
  sinceDays = 7,
): Promise<RecentRestraintRow[]> {
  const db = getDb();
  const since = new Date(asOf.getTime() - sinceDays * 86_400_000);
  const rows = await db
    .select({
      id: restraintIncidents.id,
      studentId: restraintIncidents.studentId,
      studentName: students.legalName,
      occurredAt: restraintIncidents.occurredAt,
      description: restraintIncidents.description,
      parentNotifiedAt: restraintIncidents.parentNotifiedAt,
      teaFormatDocumented: restraintIncidents.teaFormatDocumented,
      teaFormatDocumentedAt: restraintIncidents.teaFormatDocumentedAt,
    })
    .from(restraintIncidents)
    .innerJoin(students, eq(students.id, restraintIncidents.studentId))
    .where(
      and(
        eq(restraintIncidents.tenantId, tenantId),
        gte(restraintIncidents.occurredAt, since),
      ),
    )
    .orderBy(desc(restraintIncidents.occurredAt));
  return rows;
}

function toIsoDate(d: Date): string {
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
    .toISOString()
    .slice(0, 10);
}

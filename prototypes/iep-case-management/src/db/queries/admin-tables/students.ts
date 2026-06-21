import "server-only";
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  graphEdges,
  ieps,
  iepVersions,
  orgUnits,
  persons,
  students,
} from "@/db/schema";

export interface AdminStudentRow {
  id: string;
  legalName: string;
  preferredName: string | null;
  dob: string | null;
  gradeLevel: string | null;
  status: string;
  eligibilityType: string;
  primaryLanguage: string;
  schoolId: string | null;
  schoolName: string | null;
  caseManagerName: string | null;
  iepStatus: string | null;
  nextReviewAt: Date | null;
  updatedAt: Date;
}

export interface ListAdminStudentsResult {
  rows: AdminStudentRow[];
  total: number;
}

export interface ListAdminStudentsOpts {
  page?: number;
  pageSize?: number;
  sort?: string;
  dir?: "asc" | "desc";
  q?: string;
}

const SORTABLE: Record<string, ReturnType<typeof sortColumn>> = {
  // Eagerly initialized below.
};

function sortColumn(name: string) {
  // SQL fragment for ORDER BY used inside the main query.
  switch (name) {
    case "legal_name":
      return students.legalName;
    case "grade_level":
      return students.gradeLevel;
    case "status":
      return students.status;
    case "eligibility_type":
      return students.eligibilityType;
    case "updated_at":
      return students.updatedAt;
    case "school":
      return orgUnits.name;
    default:
      return students.legalName;
  }
}

// Wire defaults so the order-by switch above is reachable from the table.
SORTABLE.legal_name = sortColumn("legal_name");

export async function listAdminStudents(
  tenantId: string,
  opts: ListAdminStudentsOpts = {},
): Promise<ListAdminStudentsResult> {
  const db = getDb();
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.max(1, Math.min(200, opts.pageSize ?? 50));
  const offset = (page - 1) * pageSize;
  const q = opts.q?.trim();

  const where = q
    ? and(
        eq(students.tenantId, tenantId),
        or(
          ilike(students.legalName, `%${q}%`),
          ilike(students.preferredName, `%${q}%`),
          ilike(students.gradeLevel, `%${q}%`),
        ),
      )
    : eq(students.tenantId, tenantId);

  const orderCol = sortColumn(opts.sort ?? "legal_name");
  const orderBy = (opts.dir ?? "asc") === "desc" ? desc(orderCol) : asc(orderCol);

  const baseRows = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      dob: students.dob,
      gradeLevel: students.gradeLevel,
      status: students.status,
      eligibilityType: students.eligibilityType,
      primaryLanguage: students.primaryLanguage,
      schoolId: orgUnits.id,
      schoolName: orgUnits.name,
      updatedAt: students.updatedAt,
    })
    .from(students)
    .leftJoin(orgUnits, eq(orgUnits.id, students.primarySchoolId))
    .where(where)
    .orderBy(orderBy)
    .limit(pageSize)
    .offset(offset);

  const ids = baseRows.map((r) => r.id);
  const cmRows = ids.length
    ? await db
        .select({
          studentId: graphEdges.objectId,
          personId: graphEdges.subjectId,
          displayName: persons.displayName,
        })
        .from(graphEdges)
        .innerJoin(persons, eq(persons.id, graphEdges.subjectId))
        .where(
          and(
            eq(graphEdges.tenantId, tenantId),
            eq(graphEdges.predicate, "CASE_MANAGES"),
            inArray(graphEdges.objectId, ids),
            // Active only.
            or(isNull(graphEdges.endAt), sql`${graphEdges.endAt} > now()`),
          ),
        )
    : [];
  const cmByStudent = new Map<string, string>();
  for (const r of cmRows) {
    if (!cmByStudent.has(r.studentId)) cmByStudent.set(r.studentId, r.displayName);
  }

  // Pull current IEP status + next review for each student. Uses the most
  // recent non-superseded version per student.
  const iepRows = ids.length
    ? await db
        .select({
          studentId: ieps.studentId,
          status: iepVersions.approvalState,
          versionNumber: iepVersions.versionNumber,
          nextReviewAt: ieps.annualReviewDueAt,
          versionCreatedAt: iepVersions.createdAt,
        })
        .from(iepVersions)
        .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
        .where(
          and(
            eq(iepVersions.tenantId, tenantId),
            inArray(ieps.studentId, ids),
            isNull(iepVersions.supersededAt),
          ),
        )
        .orderBy(desc(iepVersions.versionNumber))
    : [];
  const iepByStudent = new Map<
    string,
    { status: string; nextReviewAt: Date | null }
  >();
  for (const r of iepRows) {
    if (!iepByStudent.has(r.studentId)) {
      iepByStudent.set(r.studentId, {
        status: r.status,
        nextReviewAt: r.nextReviewAt,
      });
    }
  }

  const [{ total } = { total: 0 }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(students)
    .where(where);

  const rows: AdminStudentRow[] = baseRows.map((r) => ({
    id: r.id,
    legalName: r.legalName,
    preferredName: r.preferredName,
    dob: r.dob,
    gradeLevel: r.gradeLevel,
    status: r.status,
    eligibilityType: r.eligibilityType,
    primaryLanguage: r.primaryLanguage,
    schoolId: r.schoolId ?? null,
    schoolName: r.schoolName ?? null,
    caseManagerName: cmByStudent.get(r.id) ?? null,
    iepStatus: iepByStudent.get(r.id)?.status ?? null,
    nextReviewAt: iepByStudent.get(r.id)?.nextReviewAt ?? null,
    updatedAt: r.updatedAt,
  }));

  return { rows, total: Number(total ?? 0) };
}

export interface AdminStudentDetail {
  id: string;
  legalName: string;
  preferredName: string | null;
  dob: string | null;
  gradeLevel: string | null;
  status: string;
  eligibilityType: string;
  primaryLanguage: string;
  suspectedDisabilityFlag: boolean;
  schoolId: string | null;
  schoolName: string | null;
  externalIds: Record<string, string>;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  caseManagers: Array<{ personId: string; displayName: string }>;
  legalParties: Array<{ personId: string; displayName: string; partyType: string | null }>;
  iepVersions: Array<{
    id: string;
    iepId: string;
    versionNumber: number;
    approvalState: string;
    effectiveAt: Date;
    supersededAt: Date | null;
  }>;
}

export async function getAdminStudent(
  tenantId: string,
  studentId: string,
): Promise<AdminStudentDetail | null> {
  const db = getDb();
  const [s] = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      dob: students.dob,
      gradeLevel: students.gradeLevel,
      status: students.status,
      eligibilityType: students.eligibilityType,
      primaryLanguage: students.primaryLanguage,
      suspectedDisabilityFlag: students.suspectedDisabilityFlag,
      externalIds: students.externalIds,
      metadata: students.metadata,
      createdAt: students.createdAt,
      updatedAt: students.updatedAt,
      schoolId: orgUnits.id,
      schoolName: orgUnits.name,
    })
    .from(students)
    .leftJoin(orgUnits, eq(orgUnits.id, students.primarySchoolId))
    .where(and(eq(students.tenantId, tenantId), eq(students.id, studentId)))
    .limit(1);
  if (!s) return null;

  const cmEdges = await db
    .select({
      personId: graphEdges.subjectId,
      displayName: persons.displayName,
    })
    .from(graphEdges)
    .innerJoin(persons, eq(persons.id, graphEdges.subjectId))
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.predicate, "CASE_MANAGES"),
        eq(graphEdges.objectId, studentId),
        or(isNull(graphEdges.endAt), sql`${graphEdges.endAt} > now()`),
      ),
    );

  const lpEdges = await db
    .select({
      personId: graphEdges.subjectId,
      displayName: persons.displayName,
      metadata: graphEdges.metadata,
    })
    .from(graphEdges)
    .innerJoin(persons, eq(persons.id, graphEdges.subjectId))
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
        eq(graphEdges.objectId, studentId),
        or(isNull(graphEdges.endAt), sql`${graphEdges.endAt} > now()`),
      ),
    );

  const versions = await db
    .select({
      id: iepVersions.id,
      iepId: iepVersions.iepId,
      versionNumber: iepVersions.versionNumber,
      approvalState: iepVersions.approvalState,
      effectiveAt: iepVersions.effectiveAt,
      supersededAt: iepVersions.supersededAt,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(and(eq(iepVersions.tenantId, tenantId), eq(ieps.studentId, studentId)))
    .orderBy(desc(iepVersions.versionNumber));

  return {
    id: s.id,
    legalName: s.legalName,
    preferredName: s.preferredName,
    dob: s.dob,
    gradeLevel: s.gradeLevel,
    status: s.status,
    eligibilityType: s.eligibilityType,
    primaryLanguage: s.primaryLanguage,
    suspectedDisabilityFlag: s.suspectedDisabilityFlag,
    externalIds: s.externalIds ?? {},
    metadata: s.metadata ?? {},
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
    schoolId: s.schoolId ?? null,
    schoolName: s.schoolName ?? null,
    caseManagers: cmEdges.map((r) => ({
      personId: r.personId,
      displayName: r.displayName,
    })),
    legalParties: lpEdges.map((r) => ({
      personId: r.personId,
      displayName: r.displayName,
      partyType: ((r.metadata ?? {}) as Record<string, unknown>)["partyType"] as
        | string
        | null
        | undefined ?? null,
    })),
    iepVersions: versions.map((v) => ({
      id: v.id,
      iepId: v.iepId,
      versionNumber: v.versionNumber,
      approvalState: v.approvalState,
      effectiveAt: v.effectiveAt,
      supersededAt: v.supersededAt,
    })),
  };
}

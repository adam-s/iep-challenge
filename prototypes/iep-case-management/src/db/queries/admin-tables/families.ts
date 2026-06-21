import "server-only";
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { graphEdges, persons, students } from "@/db/schema";

export interface AdminFamilyRow {
  personId: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  preferredLanguage: string;
  status: string;
  studentCount: number;
}

export async function listAdminFamilies(
  tenantId: string,
  opts: {
    page?: number;
    pageSize?: number;
    sort?: string;
    dir?: "asc" | "desc";
    q?: string;
  } = {},
): Promise<{ rows: AdminFamilyRow[]; total: number }> {
  const db = getDb();
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.max(1, Math.min(200, opts.pageSize ?? 50));
  const offset = (page - 1) * pageSize;
  const q = opts.q?.trim();

  // family = persons with at least one IS_LEGAL_PARTY_FOR edge
  const filters = [eq(persons.tenantId, tenantId)];
  if (q) {
    filters.push(
      or(
        ilike(persons.displayName, `%${q}%`),
        ilike(persons.email, `%${q}%`),
      )!,
    );
  }

  const orderCol =
    opts.sort === "email"
      ? persons.email
      : opts.sort === "status"
        ? persons.status
        : persons.displayName;
  const orderBy = (opts.dir ?? "asc") === "desc" ? desc(orderCol) : asc(orderCol);

  const baseRows = await db
    .selectDistinct({
      id: persons.id,
      displayName: persons.displayName,
      email: persons.email,
      phone: persons.phone,
      preferredLanguage: persons.preferredLanguage,
      status: persons.status,
    })
    .from(persons)
    .innerJoin(graphEdges, eq(graphEdges.subjectId, persons.id))
    .where(
      and(
        ...filters,
        eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
        or(isNull(graphEdges.endAt), sql`${graphEdges.endAt} > now()`),
      ),
    )
    .orderBy(orderBy)
    .limit(pageSize)
    .offset(offset);

  const ids = baseRows.map((r) => r.id);
  const counts = ids.length
    ? await db
        .select({
          personId: graphEdges.subjectId,
          n: sql<number>`count(distinct ${graphEdges.objectId})::int`,
        })
        .from(graphEdges)
        .where(
          and(
            eq(graphEdges.tenantId, tenantId),
            eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
            inArray(graphEdges.subjectId, ids),
            or(isNull(graphEdges.endAt), sql`${graphEdges.endAt} > now()`),
          ),
        )
        .groupBy(graphEdges.subjectId)
    : [];
  const countByPerson = new Map<string, number>();
  for (const r of counts) countByPerson.set(r.personId, Number(r.n));

  const [{ total } = { total: 0 }] = await db
    .select({
      total: sql<number>`count(distinct ${persons.id})::int`,
    })
    .from(persons)
    .innerJoin(graphEdges, eq(graphEdges.subjectId, persons.id))
    .where(
      and(
        ...filters,
        eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
        or(isNull(graphEdges.endAt), sql`${graphEdges.endAt} > now()`),
      ),
    );

  return {
    rows: baseRows.map((r) => ({
      personId: r.id,
      displayName: r.displayName,
      email: r.email,
      phone: r.phone,
      preferredLanguage: r.preferredLanguage,
      status: r.status,
      studentCount: countByPerson.get(r.id) ?? 0,
    })),
    total: Number(total ?? 0),
  };
}

export interface AdminFamilyDetail {
  personId: string;
  displayName: string;
  legalName: string | null;
  email: string | null;
  phone: string | null;
  preferredLanguage: string;
  status: string;
  externalIds: Record<string, string>;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  students: Array<{
    studentId: string;
    legalName: string;
    preferredName: string | null;
    gradeLevel: string | null;
    partyType: string | null;
    edgeStart: Date | null;
    edgeEnd: Date | null;
  }>;
}

export async function getAdminFamily(
  tenantId: string,
  personId: string,
): Promise<AdminFamilyDetail | null> {
  const db = getDb();
  const [p] = await db
    .select()
    .from(persons)
    .where(and(eq(persons.tenantId, tenantId), eq(persons.id, personId)))
    .limit(1);
  if (!p) return null;

  const edgeRows = await db
    .select({
      studentId: graphEdges.objectId,
      metadata: graphEdges.metadata,
      startAt: graphEdges.startAt,
      endAt: graphEdges.endAt,
    })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
        eq(graphEdges.subjectId, personId),
      ),
    )
    .orderBy(asc(graphEdges.startAt));
  const studentIds = Array.from(new Set(edgeRows.map((r) => r.studentId)));
  let studentList: AdminFamilyDetail["students"] = [];
  if (studentIds.length > 0) {
    const stuRows = await db
      .select({
        id: students.id,
        legalName: students.legalName,
        preferredName: students.preferredName,
        gradeLevel: students.gradeLevel,
      })
      .from(students)
      .where(and(eq(students.tenantId, tenantId), inArray(students.id, studentIds)));
    const stuById = new Map(stuRows.map((s) => [s.id, s]));
    studentList = edgeRows
      .map((e) => {
        const stu = stuById.get(e.studentId);
        if (!stu) return null;
        return {
          studentId: stu.id,
          legalName: stu.legalName,
          preferredName: stu.preferredName,
          gradeLevel: stu.gradeLevel,
          partyType: ((e.metadata ?? {}) as Record<string, unknown>)["partyType"] as
            | string
            | null
            | undefined ?? null,
          edgeStart: e.startAt,
          edgeEnd: e.endAt,
        };
      })
      .filter((x): x is AdminFamilyDetail["students"][number] => x !== null);
  }

  return {
    personId: p.id,
    displayName: p.displayName,
    legalName: p.legalName,
    email: p.email,
    phone: p.phone,
    preferredLanguage: p.preferredLanguage,
    status: p.status,
    externalIds: (p.externalIds ?? {}) as Record<string, string>,
    metadata: (p.metadata ?? {}) as Record<string, unknown>,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    students: studentList,
  };
}

import "server-only";
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { graphEdges, persons, roleAssignments } from "@/db/schema";

export interface AdminStaffRow {
  personId: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  status: string;
  preferredLanguage: string;
  roles: Array<{
    roleType: string;
    scopeKind: string;
    scopeId: string | null;
    isPrimary: boolean;
  }>;
  caseloadCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListAdminStaffOpts {
  page?: number;
  pageSize?: number;
  sort?: string;
  dir?: "asc" | "desc";
  q?: string;
}

export async function listAdminStaff(
  tenantId: string,
  opts: ListAdminStaffOpts = {},
): Promise<{ rows: AdminStaffRow[]; total: number }> {
  const db = getDb();
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.max(1, Math.min(200, opts.pageSize ?? 50));
  const offset = (page - 1) * pageSize;
  const q = opts.q?.trim();

  // We only want persons who hold at least one role assignment.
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

  // distinct persons with at least one role
  const baseRows = await db
    .selectDistinct({
      id: persons.id,
      displayName: persons.displayName,
      email: persons.email,
      phone: persons.phone,
      status: persons.status,
      preferredLanguage: persons.preferredLanguage,
      createdAt: persons.createdAt,
      updatedAt: persons.updatedAt,
    })
    .from(persons)
    .innerJoin(roleAssignments, eq(roleAssignments.personId, persons.id))
    .where(and(...filters))
    .orderBy(orderBy)
    .limit(pageSize)
    .offset(offset);

  const ids = baseRows.map((r) => r.id);

  const roleRows = ids.length
    ? await db
        .select({
          personId: roleAssignments.personId,
          roleType: roleAssignments.roleType,
          scopeKind: roleAssignments.scopeKind,
          scopeId: roleAssignments.scopeId,
          isPrimary: roleAssignments.isPrimary,
          endAt: roleAssignments.endAt,
        })
        .from(roleAssignments)
        .where(
          and(
            eq(roleAssignments.tenantId, tenantId),
            inArray(roleAssignments.personId, ids),
          ),
        )
    : [];
  const rolesByPerson = new Map<string, AdminStaffRow["roles"]>();
  for (const r of roleRows) {
    if (r.endAt && r.endAt < new Date()) continue;
    if (!rolesByPerson.has(r.personId)) rolesByPerson.set(r.personId, []);
    rolesByPerson.get(r.personId)!.push({
      roleType: r.roleType,
      scopeKind: r.scopeKind,
      scopeId: r.scopeId,
      isPrimary: r.isPrimary === "true",
    });
  }

  const caseloadRows = ids.length
    ? await db
        .select({
          personId: graphEdges.subjectId,
          n: sql<number>`count(distinct ${graphEdges.objectId})::int`,
        })
        .from(graphEdges)
        .where(
          and(
            eq(graphEdges.tenantId, tenantId),
            eq(graphEdges.predicate, "CASE_MANAGES"),
            inArray(graphEdges.subjectId, ids),
            or(isNull(graphEdges.endAt), sql`${graphEdges.endAt} > now()`),
          ),
        )
        .groupBy(graphEdges.subjectId)
    : [];
  const caseloadByPerson = new Map<string, number>();
  for (const r of caseloadRows) caseloadByPerson.set(r.personId, Number(r.n));

  // count distinct persons with role
  const [{ total } = { total: 0 }] = await db
    .select({
      total: sql<number>`count(distinct ${persons.id})::int`,
    })
    .from(persons)
    .innerJoin(roleAssignments, eq(roleAssignments.personId, persons.id))
    .where(and(...filters));

  return {
    rows: baseRows.map((r) => ({
      personId: r.id,
      displayName: r.displayName,
      email: r.email,
      phone: r.phone,
      status: r.status,
      preferredLanguage: r.preferredLanguage,
      roles: rolesByPerson.get(r.id) ?? [],
      caseloadCount: caseloadByPerson.get(r.id) ?? 0,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    })),
    total: Number(total ?? 0),
  };
}

export interface AdminStaffDetail {
  personId: string;
  displayName: string;
  legalName: string | null;
  email: string | null;
  phone: string | null;
  status: string;
  preferredLanguage: string;
  externalIds: Record<string, string>;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  roles: Array<{
    id: string;
    roleType: string;
    scopeKind: string;
    scopeId: string | null;
    isPrimary: boolean;
    sourceBasis: string;
    startAt: Date;
    endAt: Date | null;
  }>;
  caseload: Array<{ studentId: string; legalName: string; preferredName: string | null }>;
}

export async function getAdminStaff(
  tenantId: string,
  personId: string,
): Promise<AdminStaffDetail | null> {
  const db = getDb();
  const [p] = await db
    .select()
    .from(persons)
    .where(and(eq(persons.tenantId, tenantId), eq(persons.id, personId)))
    .limit(1);
  if (!p) return null;

  const rolesRows = await db
    .select()
    .from(roleAssignments)
    .where(
      and(
        eq(roleAssignments.tenantId, tenantId),
        eq(roleAssignments.personId, personId),
      ),
    )
    .orderBy(desc(roleAssignments.startAt));

  // caseload = students this person CASE_MANAGES
  const caseEdgeRows = await db
    .select({ studentId: graphEdges.objectId })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.predicate, "CASE_MANAGES"),
        eq(graphEdges.subjectId, personId),
        or(isNull(graphEdges.endAt), sql`${graphEdges.endAt} > now()`),
      ),
    );
  const studentIds = Array.from(new Set(caseEdgeRows.map((r) => r.studentId)));
  let caseload: AdminStaffDetail["caseload"] = [];
  if (studentIds.length > 0) {
    const { students } = await import("@/db/schema");
    const stuRows = await db
      .select({
        id: students.id,
        legalName: students.legalName,
        preferredName: students.preferredName,
      })
      .from(students)
      .where(and(eq(students.tenantId, tenantId), inArray(students.id, studentIds)));
    caseload = stuRows.map((r) => ({
      studentId: r.id,
      legalName: r.legalName,
      preferredName: r.preferredName,
    }));
  }

  return {
    personId: p.id,
    displayName: p.displayName,
    legalName: p.legalName,
    email: p.email,
    phone: p.phone,
    status: p.status,
    preferredLanguage: p.preferredLanguage,
    externalIds: (p.externalIds ?? {}) as Record<string, string>,
    metadata: (p.metadata ?? {}) as Record<string, unknown>,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    roles: rolesRows.map((r) => ({
      id: r.id,
      roleType: r.roleType,
      scopeKind: r.scopeKind,
      scopeId: r.scopeId,
      isPrimary: r.isPrimary === "true",
      sourceBasis: r.sourceBasis,
      startAt: r.startAt,
      endAt: r.endAt,
    })),
    caseload,
  };
}

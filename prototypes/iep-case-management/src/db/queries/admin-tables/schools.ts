import "server-only";
import { and, asc, desc, eq, ilike, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { orgUnits, students } from "@/db/schema";

export interface AdminSchoolRow {
  id: string;
  name: string;
  type: string;
  parentName: string | null;
  schoolYear: string | null;
  active: string;
  studentCount: number;
}

export async function listAdminSchools(
  tenantId: string,
  opts: {
    page?: number;
    pageSize?: number;
    sort?: string;
    dir?: "asc" | "desc";
    q?: string;
  } = {},
): Promise<{ rows: AdminSchoolRow[]; total: number }> {
  const db = getDb();
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.max(1, Math.min(200, opts.pageSize ?? 50));
  const offset = (page - 1) * pageSize;
  const q = opts.q?.trim();
  const filters = [
    eq(orgUnits.tenantId, tenantId),
    eq(orgUnits.type, "school"),
  ];
  if (q) filters.push(ilike(orgUnits.name, `%${q}%`));

  const orderCol =
    opts.sort === "school_year"
      ? orgUnits.schoolYear
      : opts.sort === "type"
        ? orgUnits.type
        : orgUnits.name;
  const orderBy = (opts.dir ?? "asc") === "desc" ? desc(orderCol) : asc(orderCol);

  const baseRows = await db
    .select({
      id: orgUnits.id,
      name: orgUnits.name,
      type: orgUnits.type,
      parentOrgUnitId: orgUnits.parentOrgUnitId,
      schoolYear: orgUnits.schoolYear,
      active: orgUnits.active,
    })
    .from(orgUnits)
    .where(and(...filters))
    .orderBy(orderBy)
    .limit(pageSize)
    .offset(offset);

  const ids = baseRows.map((r) => r.id);
  const counts = ids.length
    ? await db
        .select({
          schoolId: students.primarySchoolId,
          n: sql<number>`count(*)::int`,
        })
        .from(students)
        .where(
          and(
            eq(students.tenantId, tenantId),
            inArray(students.primarySchoolId, ids),
          ),
        )
        .groupBy(students.primarySchoolId)
    : [];
  const countByOrg = new Map<string, number>();
  for (const r of counts) {
    if (r.schoolId) countByOrg.set(r.schoolId, Number(r.n));
  }

  // Parent name lookup
  const parentIds = Array.from(
    new Set(baseRows.map((r) => r.parentOrgUnitId).filter((x): x is string => Boolean(x))),
  );
  const parentRows = parentIds.length
    ? await db
        .select({ id: orgUnits.id, name: orgUnits.name })
        .from(orgUnits)
        .where(inArray(orgUnits.id, parentIds))
    : [];
  const parentByOrg = new Map(parentRows.map((p) => [p.id, p.name]));

  const [{ total } = { total: 0 }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(orgUnits)
    .where(and(...filters));

  return {
    rows: baseRows.map((r) => ({
      id: r.id,
      name: r.name,
      type: r.type,
      parentName: r.parentOrgUnitId ? (parentByOrg.get(r.parentOrgUnitId) ?? null) : null,
      schoolYear: r.schoolYear,
      active: r.active,
      studentCount: countByOrg.get(r.id) ?? 0,
    })),
    total: Number(total ?? 0),
  };
}

export interface AdminSchoolDetail {
  id: string;
  name: string;
  type: string;
  parent: { id: string; name: string } | null;
  schoolYear: string | null;
  active: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
  studentCount: number;
  recentStudents: Array<{
    id: string;
    legalName: string;
    preferredName: string | null;
    gradeLevel: string | null;
  }>;
}

export async function getAdminSchool(
  tenantId: string,
  schoolId: string,
): Promise<AdminSchoolDetail | null> {
  const db = getDb();
  const [s] = await db
    .select()
    .from(orgUnits)
    .where(and(eq(orgUnits.tenantId, tenantId), eq(orgUnits.id, schoolId)))
    .limit(1);
  if (!s) return null;
  let parent: AdminSchoolDetail["parent"] = null;
  if (s.parentOrgUnitId) {
    const [p] = await db
      .select({ id: orgUnits.id, name: orgUnits.name })
      .from(orgUnits)
      .where(eq(orgUnits.id, s.parentOrgUnitId))
      .limit(1);
    if (p) parent = { id: p.id, name: p.name };
  }
  const [{ n } = { n: 0 }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(students)
    .where(
      and(eq(students.tenantId, tenantId), eq(students.primarySchoolId, schoolId)),
    );
  const recent = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      gradeLevel: students.gradeLevel,
    })
    .from(students)
    .where(
      and(eq(students.tenantId, tenantId), eq(students.primarySchoolId, schoolId)),
    )
    .orderBy(desc(students.updatedAt))
    .limit(20);
  return {
    id: s.id,
    name: s.name,
    type: s.type,
    parent,
    schoolYear: s.schoolYear,
    active: s.active,
    metadata: (s.metadata ?? {}) as Record<string, unknown>,
    createdAt: s.createdAt,
    studentCount: Number(n ?? 0),
    recentStudents: recent,
  };
}

import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  graphEdges,
  iepVersions,
  ieps,
  orgUnits,
  persons,
  roleAssignments,
  sections,
  students,
} from "@/db/schema";
import type { ActingPersona } from "@/types/graph";
import { deriveVisibility } from "@/lib/rights/derive";

export interface StudentListRow {
  id: string;
  legalName: string;
  preferredName: string | null;
  gradeLevel: string | null;
  schoolName: string | null;
  caseManagerId: string | null;
  caseManagerName: string | null;
  activeIepVersionId: string | null;
  eligibilityType: string;
  primaryLanguage: string;
}

export async function listStudents(
  tenantId: string,
  persona: ActingPersona,
): Promise<StudentListRow[]> {
  const db = getDb();

  // Pull all stored edges for the rights derivation. v1 dataset is small;
  // for larger tenants this would be replaced by a server-side filter using
  // effective_access materialization.
  const edges = await db
    .select({
      id: graphEdges.id,
      predicate: graphEdges.predicate,
      subjectKind: graphEdges.subjectKind,
      subjectId: graphEdges.subjectId,
      objectKind: graphEdges.objectKind,
      objectId: graphEdges.objectId,
      derived: graphEdges.derived,
      sourceBasis: graphEdges.sourceBasis,
      sourceRef: graphEdges.sourceRef,
      startAt: graphEdges.startAt,
      endAt: graphEdges.endAt,
    })
    .from(graphEdges)
    .where(
      and(eq(graphEdges.tenantId, tenantId), eq(graphEdges.derived, false)),
    );

  const scope = deriveVisibility(
    persona,
    edges.map((e) => ({
      ...e,
      sourceRef: e.sourceRef ?? undefined,
      startAt: e.startAt?.toISOString() ?? null,
      endAt: e.endAt?.toISOString() ?? null,
    })),
  );

  const visibleStudentIds =
    persona.kind === "administrator"
      ? null
      : [...scope.studentIds];
  if (visibleStudentIds && visibleStudentIds.length === 0) return [];

  const rows = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      gradeLevel: students.gradeLevel,
      schoolName: orgUnits.name,
      eligibilityType: students.eligibilityType,
      primaryLanguage: students.primaryLanguage,
    })
    .from(students)
    .leftJoin(orgUnits, eq(orgUnits.id, students.primarySchoolId))
    .where(
      visibleStudentIds
        ? and(
            eq(students.tenantId, tenantId),
            inArray(students.id, visibleStudentIds),
          )
        : eq(students.tenantId, tenantId),
    );

  // Case manager + active IEP for each.
  const caseEdges = edges.filter(
    (e) => e.predicate === "CASE_MANAGES" && e.objectKind === "student",
  );
  const activeIepEdges = edges.filter(
    (e) =>
      e.predicate === "HAS_ACTIVE_IEP" && e.subjectKind === "student",
  );
  const personIds = Array.from(new Set(caseEdges.map((e) => e.subjectId)));
  const personRows = personIds.length
    ? await db
        .select({ id: persons.id, displayName: persons.displayName })
        .from(persons)
        .where(
          and(
            eq(persons.tenantId, tenantId),
            inArray(persons.id, personIds),
          ),
        )
    : [];
  const personById = new Map(personRows.map((p) => [p.id, p.displayName]));

  return rows.map((s) => {
    const caseEdge = caseEdges.find((e) => e.objectId === s.id);
    const iepEdge = activeIepEdges.find((e) => e.subjectId === s.id);
    return {
      id: s.id,
      legalName: s.legalName,
      preferredName: s.preferredName,
      gradeLevel: s.gradeLevel,
      schoolName: s.schoolName,
      caseManagerId: caseEdge?.subjectId ?? null,
      caseManagerName: caseEdge ? personById.get(caseEdge.subjectId) ?? null : null,
      activeIepVersionId: iepEdge?.objectId ?? null,
      eligibilityType: s.eligibilityType,
      primaryLanguage: s.primaryLanguage,
    };
  });
}

export interface PersonListRow {
  id: string;
  displayName: string;
  email: string | null;
  primaryRole: string | null;
  primaryScopeName: string | null;
}

export async function listPeople(tenantId: string): Promise<PersonListRow[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: persons.id,
      displayName: persons.displayName,
      email: persons.email,
      roleType: roleAssignments.roleType,
      scopeKind: roleAssignments.scopeKind,
      scopeId: roleAssignments.scopeId,
    })
    .from(persons)
    .leftJoin(roleAssignments, eq(roleAssignments.personId, persons.id))
    .where(eq(persons.tenantId, tenantId));

  // Hydrate org-unit names for scope.
  const scopeIds = Array.from(
    new Set(
      rows
        .map((r) => r.scopeId)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  const orgRows = scopeIds.length
    ? await db
        .select({ id: orgUnits.id, name: orgUnits.name })
        .from(orgUnits)
        .where(inArray(orgUnits.id, scopeIds))
    : [];
  const orgById = new Map(orgRows.map((o) => [o.id, o.name]));

  // Collapse to one row per person (keep first role).
  const seen = new Set<string>();
  const out: PersonListRow[] = [];
  for (const r of rows) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    out.push({
      id: r.id,
      displayName: r.displayName,
      email: r.email,
      primaryRole: r.roleType ?? null,
      primaryScopeName: r.scopeId ? orgById.get(r.scopeId) ?? null : null,
    });
  }
  out.sort((a, b) => a.displayName.localeCompare(b.displayName));
  return out;
}

export interface IepListRow {
  iepId: string;
  iepVersionId: string;
  versionNumber: number;
  studentId: string;
  studentName: string;
  effectiveAt: string;
  approvalState: string;
}

export async function listActiveIeps(tenantId: string): Promise<IepListRow[]> {
  const db = getDb();
  const rows = await db
    .select({
      iepId: ieps.id,
      iepVersionId: iepVersions.id,
      versionNumber: iepVersions.versionNumber,
      studentId: ieps.studentId,
      studentName: students.legalName,
      effectiveAt: iepVersions.effectiveAt,
      approvalState: iepVersions.approvalState,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .innerJoin(students, eq(students.id, ieps.studentId))
    .where(
      and(
        eq(iepVersions.tenantId, tenantId),
        isNull(iepVersions.supersededAt),
      ),
    )
    .orderBy(desc(iepVersions.effectiveAt));
  return rows.map((r) => ({
    iepId: r.iepId,
    iepVersionId: r.iepVersionId,
    versionNumber: r.versionNumber,
    studentId: r.studentId,
    studentName: r.studentName,
    effectiveAt: r.effectiveAt.toISOString(),
    approvalState: r.approvalState,
  }));
}

export async function listSectionsForTenant(tenantId: string) {
  const db = getDb();
  return db
    .select()
    .from(sections)
    .where(eq(sections.tenantId, tenantId));
}

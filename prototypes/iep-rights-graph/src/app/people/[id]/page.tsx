import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getDb } from "@/db/client";
import {
  graphEdges,
  orgUnits,
  persons,
  roleAssignments,
  sections,
  studentGuardians,
  students,
} from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";

export default async function PersonDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = getDb();
  const tenantId = await getActiveTenantId();

  const [person] = await db
    .select()
    .from(persons)
    .where(and(eq(persons.tenantId, tenantId), eq(persons.id, id)))
    .limit(1);
  if (!person) notFound();

  const [roleRows, teachesRows, caseManagesRows, providesRows, guardianOfRows] =
    await Promise.all([
      db
        .select({
          roleType: roleAssignments.roleType,
          scopeKind: roleAssignments.scopeKind,
          scopeId: roleAssignments.scopeId,
          startAt: roleAssignments.startAt,
          orgName: orgUnits.name,
        })
        .from(roleAssignments)
        .leftJoin(orgUnits, eq(orgUnits.id, roleAssignments.scopeId))
        .where(eq(roleAssignments.personId, id)),
      db
        .select({
          sectionId: sections.id,
          title: sections.title,
          courseCode: sections.courseCode,
        })
        .from(sections)
        .where(
          and(
            eq(sections.tenantId, tenantId),
            eq(sections.teacherOfRecordId, id),
          ),
        ),
      db
        .select({
          subjectId: graphEdges.subjectId,
          objectId: graphEdges.objectId,
        })
        .from(graphEdges)
        .where(
          and(
            eq(graphEdges.tenantId, tenantId),
            eq(graphEdges.predicate, "CASE_MANAGES"),
            eq(graphEdges.subjectId, id),
            eq(graphEdges.derived, false),
          ),
        ),
      db
        .select({
          subjectId: graphEdges.subjectId,
          objectId: graphEdges.objectId,
        })
        .from(graphEdges)
        .where(
          and(
            eq(graphEdges.tenantId, tenantId),
            eq(graphEdges.predicate, "PROVIDES_SERVICE_TO"),
            eq(graphEdges.subjectId, id),
            eq(graphEdges.derived, false),
          ),
        ),
      db
        .select()
        .from(studentGuardians)
        .where(
          and(
            eq(studentGuardians.tenantId, tenantId),
            eq(studentGuardians.personId, id),
          ),
        ),
    ]);

  const studentIds = Array.from(
    new Set([
      ...caseManagesRows.map((r) => r.objectId),
      ...providesRows.map((r) => r.objectId),
      ...guardianOfRows.map((r) => r.studentId),
    ]),
  );
  const studentRows = studentIds.length
    ? await db
        .select({
          id: students.id,
          name: students.legalName,
          gradeLevel: students.gradeLevel,
        })
        .from(students)
        .where(
          and(
            eq(students.tenantId, tenantId),
            inArray(students.id, studentIds),
          ),
        )
    : [];

  const roleSummary = roleRows[0];

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          Person
        </p>
        <h2 className="text-2xl font-semibold tracking-tight">
          {person.displayName}
        </h2>
        <p className="text-sm text-muted-foreground">
          {roleSummary
            ? `${roleSummary.roleType.replace(/_/g, " ")}${
                roleSummary.orgName ? ` · ${roleSummary.orgName}` : ""
              }`
            : "Guardian"}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Sections taught</CardTitle>
            <CardDescription>TEACHES edges</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            {teachesRows.length === 0 && (
              <p className="text-muted-foreground">None.</p>
            )}
            {teachesRows.map((s) => (
              <div
                key={s.sectionId}
                className="flex items-center justify-between rounded border bg-card px-3 py-2"
              >
                <span className="font-medium">{s.title}</span>
                <span className="text-xs text-muted-foreground">
                  {s.courseCode}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Students reached</CardTitle>
            <CardDescription>
              Case management, services, and guardianship
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            {studentRows.length === 0 && (
              <p className="text-muted-foreground">None.</p>
            )}
            {studentRows.map((s) => (
              <Link
                key={s.id}
                href={`/students/${s.id}`}
                className="flex items-center justify-between rounded border bg-card px-3 py-2 hover:bg-accent"
              >
                <span className="font-medium">{s.name}</span>
                <span className="text-xs text-muted-foreground">
                  Grade {s.gradeLevel ?? "—"}
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Roles</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5 text-sm">
          {roleRows.length === 0 ? (
            <p className="text-muted-foreground">No role assignments recorded.</p>
          ) : (
            roleRows.map((r, i) => (
              <div key={i} className="flex items-center justify-between">
                <span>
                  {r.roleType.replace(/_/g, " ")}
                  {r.orgName ? ` · ${r.orgName}` : ""}
                </span>
                <span className="text-xs text-muted-foreground">
                  since {r.startAt.toLocaleDateString()}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </main>
  );
}

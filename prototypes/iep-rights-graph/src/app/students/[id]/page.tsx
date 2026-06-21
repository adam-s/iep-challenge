import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, inArray, isNull } from "drizzle-orm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getDb } from "@/db/client";
import {
  goals,
  iepVersions,
  ieps,
  orgUnits,
  persons,
  servicePlans,
  studentGuardians,
  students,
  supportObligations,
} from "@/db/schema";
import { getActingPersona } from "@/lib/rights/persona";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getTenantStoredEdges } from "@/db/queries/edges";
import { canSeeStudent } from "@/lib/rights/derive";
import { ParentView } from "./ParentView";

export default async function StudentDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = getDb();
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();

  // Persona-aware visibility check.
  const edges = await getTenantStoredEdges(tenantId);

  if (!canSeeStudent(persona, edges, id)) notFound();

  const [studentRow] = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      gradeLevel: students.gradeLevel,
      schoolName: orgUnits.name,
    })
    .from(students)
    .leftJoin(orgUnits, eq(orgUnits.id, students.primarySchoolId))
    .where(and(eq(students.tenantId, tenantId), eq(students.id, id)))
    .limit(1);
  if (!studentRow) notFound();

  // Active IEP version for this student.
  const [versionRow] = await db
    .select()
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(
      and(
        eq(iepVersions.tenantId, tenantId),
        eq(ieps.studentId, id),
        isNull(iepVersions.supersededAt),
      ),
    )
    .limit(1);
  const activeVersion = versionRow?.iep_versions ?? null;

  const [goalRows, supportRows, serviceRows] = activeVersion
    ? await Promise.all([
        db
          .select()
          .from(goals)
          .where(eq(goals.iepVersionId, activeVersion.id)),
        db
          .select()
          .from(supportObligations)
          .where(eq(supportObligations.iepVersionId, activeVersion.id)),
        db
          .select()
          .from(servicePlans)
          .where(eq(servicePlans.iepVersionId, activeVersion.id)),
      ])
    : [[], [], []];

  // Guardians + teachers + specialists for the People tab.
  const guardianRows = await db
    .select({
      personId: studentGuardians.personId,
      relationship: studentGuardians.relationship,
      name: persons.displayName,
      email: persons.email,
    })
    .from(studentGuardians)
    .innerJoin(persons, eq(persons.id, studentGuardians.personId))
    .where(
      and(
        eq(studentGuardians.tenantId, tenantId),
        eq(studentGuardians.studentId, id),
      ),
    );

  const responsibleEdges = edges.filter(
    (e) =>
      e.predicate === "RESPONSIBLE_FOR" &&
      (supportRows.some((s) => s.id === e.objectId) ||
        serviceRows.some((s) => s.id === e.objectId)),
  );
  const responsiblePersonIds = Array.from(
    new Set([
      ...responsibleEdges.map((e) => e.subjectId),
      ...edges
        .filter(
          (e) =>
            e.predicate === "CASE_MANAGES" && e.objectId === id,
        )
        .map((e) => e.subjectId),
      ...edges
        .filter(
          (e) =>
            e.predicate === "PROVIDES_SERVICE_TO" && e.objectId === id,
        )
        .map((e) => e.subjectId),
    ]),
  );
  const staffRows = responsiblePersonIds.length
    ? await db
        .select()
        .from(persons)
        .where(
          and(
            eq(persons.tenantId, tenantId),
            inArray(persons.id, responsiblePersonIds),
          ),
        )
    : [];

  // Parent persona renders a simpler view.
  if (persona.kind === "guardian") {
    return (
      <ParentView
        student={{
          id: studentRow.id,
          legalName: studentRow.legalName,
          preferredName: studentRow.preferredName,
          gradeLevel: studentRow.gradeLevel,
          schoolName: studentRow.schoolName ?? null,
        }}
        activeIep={
          activeVersion
            ? {
                id: activeVersion.id,
                versionNumber: activeVersion.versionNumber,
                effectiveAt: activeVersion.effectiveAt.toISOString(),
                summary: activeVersion.summary,
              }
            : null
        }
        goals={goalRows.map((g) => ({
          id: g.id,
          domain: g.domain,
          statement: g.statement,
        }))}
        supports={supportRows.map((s) => ({
          id: s.id,
          supportType: s.supportType,
          description: s.description,
        }))}
      />
    );
  }

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          Student
        </p>
        <h2 className="text-2xl font-semibold tracking-tight">
          {studentRow.legalName}
          {studentRow.preferredName &&
            studentRow.preferredName !== studentRow.legalName && (
              <span className="ml-2 text-base font-normal text-muted-foreground">
                ({studentRow.preferredName})
              </span>
            )}
        </h2>
        <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
          {studentRow.gradeLevel && <span>Grade {studentRow.gradeLevel}</span>}
          {studentRow.schoolName && <span>{studentRow.schoolName}</span>}
          {activeVersion && (
            <Link
              href={`/ieps/${activeVersion.id}`}
              className="underline-offset-2 hover:underline"
            >
              Active IEP v{activeVersion.versionNumber}
            </Link>
          )}
        </div>
      </div>

      <Tabs defaultValue="plan">
        <TabsList>
          <TabsTrigger value="plan">Plan</TabsTrigger>
          <TabsTrigger value="people">People</TabsTrigger>
          <TabsTrigger value="neighborhood">Neighborhood</TabsTrigger>
        </TabsList>

        <TabsContent value="plan" className="space-y-4">
          {!activeVersion ? (
            <p className="text-sm text-muted-foreground">
              No active IEP for this student.
            </p>
          ) : (
            <>
              <SectionList
                title="Goals"
                items={goalRows.map((g) => ({
                  key: g.id,
                  primary: `${g.domain}`,
                  secondary: g.statement,
                }))}
              />
              <SectionList
                title="Supports"
                items={supportRows.map((s) => ({
                  key: s.id,
                  primary: s.supportType,
                  secondary: s.description,
                }))}
              />
              <SectionList
                title="Services"
                items={serviceRows.map((s) => ({
                  key: s.id,
                  primary: `${s.serviceType} · ${s.minutes ?? "—"} min ${s.frequency ?? ""}`,
                  secondary: s.location ?? "",
                }))}
              />
            </>
          )}
        </TabsContent>

        <TabsContent value="people" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Guardians</CardTitle>
              <CardDescription>Stored GUARDIAN_OF edges</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5 text-sm">
              {guardianRows.length === 0 && (
                <p className="text-muted-foreground">None recorded.</p>
              )}
              {guardianRows.map((g) => (
                <div
                  key={g.personId}
                  className="flex items-center justify-between rounded border bg-card px-3 py-2"
                >
                  <Link
                    href={`/people/${g.personId}`}
                    className="font-medium underline-offset-2 hover:underline"
                  >
                    {g.name}
                  </Link>
                  <span className="text-xs text-muted-foreground">
                    {g.relationship}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Responsible staff</CardTitle>
              <CardDescription>
                Case manager, support owners, and service providers
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5 text-sm">
              {staffRows.length === 0 && (
                <p className="text-muted-foreground">None recorded.</p>
              )}
              {staffRows.map((s) => (
                <Link
                  key={s.id}
                  href={`/people/${s.id}`}
                  className="flex items-center justify-between rounded border bg-card px-3 py-2 hover:bg-accent"
                >
                  <span className="font-medium">{s.displayName}</span>
                  <span className="text-xs text-muted-foreground">
                    {s.email}
                  </span>
                </Link>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="neighborhood" className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Open the full graph rooted on this student.
          </p>
          <Link
            href={`/graph?focal=student:${studentRow.id}`}
            className="inline-flex rounded-md border bg-card px-3 py-2 text-sm font-medium underline-offset-2 hover:underline"
          >
            Open in graph explorer →
          </Link>
        </TabsContent>
      </Tabs>
    </main>
  );
}

function SectionList({
  title,
  items,
}: {
  title: string;
  items: { key: string; primary: string; secondary?: string }[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1.5 text-sm">
        {items.length === 0 ? (
          <p className="text-muted-foreground">None.</p>
        ) : (
          items.map((it) => (
            <div
              key={it.key}
              className="rounded border bg-card px-3 py-2"
            >
              <p className="font-medium">{it.primary}</p>
              {it.secondary && (
                <p className="text-muted-foreground">{it.secondary}</p>
              )}
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

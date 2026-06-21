import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { getDb } from "@/db/client";
import {
  goals,
  iepVersions,
  ieps,
  persons,
  servicePlans,
  students,
  supportObligations,
} from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";

export default async function IepDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const db = getDb();

  const [versionRow] = await db
    .select({
      versionId: iepVersions.id,
      iepId: iepVersions.iepId,
      versionNumber: iepVersions.versionNumber,
      effectiveAt: iepVersions.effectiveAt,
      approvalState: iepVersions.approvalState,
      summary: iepVersions.summary,
      studentId: ieps.studentId,
      studentName: students.legalName,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .innerJoin(students, eq(students.id, ieps.studentId))
    .where(
      and(
        eq(iepVersions.tenantId, tenantId),
        eq(iepVersions.id, id),
      ),
    )
    .limit(1);
  if (!versionRow) notFound();

  const [goalRows, supportRows, serviceRows, allVersions] = await Promise.all([
    db.select().from(goals).where(eq(goals.iepVersionId, id)),
    db
      .select()
      .from(supportObligations)
      .where(eq(supportObligations.iepVersionId, id)),
    db
      .select({
        id: servicePlans.id,
        serviceType: servicePlans.serviceType,
        minutes: servicePlans.minutes,
        frequency: servicePlans.frequency,
        location: servicePlans.location,
        providerId: servicePlans.providerId,
        providerName: persons.displayName,
      })
      .from(servicePlans)
      .leftJoin(persons, eq(persons.id, servicePlans.providerId))
      .where(eq(servicePlans.iepVersionId, id)),
    db
      .select({
        id: iepVersions.id,
        versionNumber: iepVersions.versionNumber,
        effectiveAt: iepVersions.effectiveAt,
        approvalState: iepVersions.approvalState,
      })
      .from(iepVersions)
      .where(eq(iepVersions.iepId, versionRow.iepId)),
  ]);

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          IEP version
        </p>
        <h2 className="text-2xl font-semibold tracking-tight">
          {versionRow.studentName}{" "}
          <span className="font-normal text-muted-foreground">
            · v{versionRow.versionNumber}
          </span>
        </h2>
        <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
          <span>
            Effective {versionRow.effectiveAt.toLocaleDateString()}
          </span>
          <Badge variant="secondary">{versionRow.approvalState}</Badge>
          <Link
            href={`/students/${versionRow.studentId}`}
            className="underline-offset-2 hover:underline"
          >
            Student
          </Link>
          <Link
            href={`/ieps/${versionRow.versionId}/notify`}
            className="underline-offset-2 hover:underline"
          >
            Recipient resolver →
          </Link>
          <Link
            href={`/ieps/${versionRow.versionId}/progress-report`}
            className="underline-offset-2 hover:underline"
          >
            Progress report →
          </Link>
        </div>
        {versionRow.summary && (
          <p className="pt-2 text-sm">{versionRow.summary}</p>
        )}
      </div>

      <Tabs defaultValue="goals">
        <TabsList>
          <TabsTrigger value="goals">Goals</TabsTrigger>
          <TabsTrigger value="supports">Supports</TabsTrigger>
          <TabsTrigger value="services">Services</TabsTrigger>
          <TabsTrigger value="history">Version chain</TabsTrigger>
        </TabsList>

        <TabsContent value="goals" className="space-y-2">
          {goalRows.length === 0 && (
            <p className="text-sm text-muted-foreground">No goals.</p>
          )}
          {goalRows.map((g) => (
            <Card key={g.id}>
              <CardHeader>
                <CardDescription>
                  {g.domain.replace(/_/g, " ")}
                </CardDescription>
                <CardTitle className="text-base font-medium">
                  {g.statement}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-xs text-muted-foreground">
                <div>Baseline: {g.baseline ?? "—"}</div>
                <div>Target: {g.target ?? "—"}</div>
                <div>
                  Measurement: {g.measurementMethod ?? "—"} ·{" "}
                  {g.reportingCadence ?? "—"}
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="supports" className="space-y-2">
          {supportRows.map((s) => (
            <Card key={s.id}>
              <CardHeader>
                <CardDescription>
                  {s.supportType.replace(/_/g, " ")}
                </CardDescription>
                <CardTitle className="text-base font-medium">
                  {s.description}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-xs text-muted-foreground">
                <div>Setting: {s.settingScope ?? "—"}</div>
                <div>Frequency: {s.frequency ?? "—"}</div>
                <div>Conditions: {s.conditions ?? "—"}</div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="services" className="space-y-2">
          {serviceRows.map((s) => (
            <Card key={s.id}>
              <CardHeader>
                <CardDescription>
                  {s.serviceType.replace(/_/g, " ")}
                </CardDescription>
                <CardTitle className="text-base font-medium">
                  {s.minutes ?? "—"} min · {s.frequency ?? "—"} · {s.location ?? "—"}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Provider:{" "}
                {s.providerId ? (
                  <Link
                    href={`/people/${s.providerId}`}
                    className="underline-offset-2 hover:underline"
                  >
                    {s.providerName ?? s.providerId}
                  </Link>
                ) : (
                  "—"
                )}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="history" className="space-y-2">
          {allVersions
            .sort((a, b) => b.versionNumber - a.versionNumber)
            .map((v) => (
              <Link
                key={v.id}
                href={`/ieps/${v.id}`}
                className="flex items-center justify-between rounded border bg-card px-3 py-2 hover:bg-accent"
              >
                <span>
                  v{v.versionNumber} · {v.effectiveAt.toLocaleDateString()}
                </span>
                <Badge variant="secondary">{v.approvalState}</Badge>
              </Link>
            ))}
        </TabsContent>
      </Tabs>
    </main>
  );
}

import Link from "next/link";
import { eq, sql } from "drizzle-orm";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getDb } from "@/db/client";
import {
  graphEdges,
  iepVersions,
  persons,
  sections,
  students,
} from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { summarizeCompliance } from "@/db/queries/compliance";
import { listActiveIeps } from "@/db/queries/lists";
import { getActingPersona } from "@/lib/rights/persona";

export default async function OverviewPage() {
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  const db = getDb();

  const [counts, recentIeps, compliance] = await Promise.all([
    countTiles(tenantId),
    listActiveIeps(tenantId),
    summarizeCompliance(tenantId),
  ]);

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          Acting as {persona.displayName}
        </p>
        <h2 className="text-2xl font-semibold tracking-tight">
          Overview — Sample USD
        </h2>
        <p className="text-sm text-muted-foreground">
          Canonical IEP record + typed temporal rights graph. v1 — synthetic
          fixtures.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <CountTile label="People" value={counts.people} />
        <CountTile label="Students" value={counts.students} />
        <CountTile label="Sections" value={counts.sections} />
        <CountTile label="Active IEP versions" value={counts.activeIepVersions} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Compliance signal</CardTitle>
            <CardDescription>Derived from graph state</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <Row
              label="Annual review overdue"
              value={compliance.overdueIepCount}
            />
            <Row
              label="Responsible staff not yet acknowledged"
              value={compliance.missingNoticeCount}
            />
            <Row
              label="Services with zero sessions"
              value={compliance.zeroSessionServiceCount}
            />
          </CardContent>
          <CardFooter>
            <Link
              href="/compliance"
              className="text-sm font-medium underline-offset-2 hover:underline"
            >
              Open compliance board →
            </Link>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Graph stats</CardTitle>
            <CardDescription>Stored facts only</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <Row label="Stored edges" value={counts.storedEdges} />
            <Row label="Predicates in use" value={counts.distinctPredicates} />
          </CardContent>
          <CardFooter>
            <Link
              href="/graph"
              className="text-sm font-medium underline-offset-2 hover:underline"
            >
              Explore the graph →
            </Link>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent IEP versions</CardTitle>
            <CardDescription>Newest first</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {recentIeps.slice(0, 5).map((r) => (
              <Link
                key={r.iepVersionId}
                href={`/ieps/${r.iepVersionId}`}
                className="block rounded border bg-card px-3 py-2 hover:bg-accent"
              >
                <span className="font-medium">{r.studentName}</span>
                <span className="ml-2 text-xs text-muted-foreground">
                  v{r.versionNumber} · {new Date(r.effectiveAt).toLocaleDateString()}
                </span>
              </Link>
            ))}
            {recentIeps.length === 0 && (
              <p className="text-muted-foreground">
                No IEP versions yet — run the seed script.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );

  async function countTiles(tenantId: string) {
    const [people, studentCount, sectionCount, activeIepVersions, edgeCount, predicateCount] =
      await Promise.all([
        db
          .select({ count: sql<number>`COUNT(*)` })
          .from(persons)
          .where(eq(persons.tenantId, tenantId)),
        db
          .select({ count: sql<number>`COUNT(*)` })
          .from(students)
          .where(eq(students.tenantId, tenantId)),
        db
          .select({ count: sql<number>`COUNT(*)` })
          .from(sections)
          .where(eq(sections.tenantId, tenantId)),
        db
          .select({ count: sql<number>`COUNT(*)` })
          .from(iepVersions)
          .where(eq(iepVersions.tenantId, tenantId)),
        db
          .select({ count: sql<number>`COUNT(*)` })
          .from(graphEdges)
          .where(eq(graphEdges.tenantId, tenantId)),
        db
          .select({ count: sql<number>`COUNT(DISTINCT predicate)` })
          .from(graphEdges)
          .where(eq(graphEdges.tenantId, tenantId)),
      ]);
    return {
      people: Number(people[0]?.count ?? 0),
      students: Number(studentCount[0]?.count ?? 0),
      sections: Number(sectionCount[0]?.count ?? 0),
      activeIepVersions: Number(activeIepVersions[0]?.count ?? 0),
      storedEdges: Number(edgeCount[0]?.count ?? 0),
      distinctPredicates: Number(predicateCount[0]?.count ?? 0),
    };
  }
}

function CountTile({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-3xl font-semibold">{value}</CardTitle>
      </CardHeader>
    </Card>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

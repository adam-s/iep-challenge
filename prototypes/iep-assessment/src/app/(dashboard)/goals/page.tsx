// /goals — flat directory of every active goal across the caseload.
//
// Useful as a quick "where's that math-fluency goal again?" surface
// without paging through each student. Goals are grouped by student so
// the IEP context stays visible. Click a card to open the goal builder
// at /goals/[id].
//
// M3's /library page will be a templates-and-DnD surface; this index is
// more like a working list of in-flight goals.

import Link from "next/link";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { ChevronRight, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDb } from "@/db/client";
import { goals, iepVersions, ieps, students } from "@/db/schema";
import { getActiveTenantId } from "@/lib/active-tenant";

export const dynamic = "force-dynamic";

type GoalRow = {
  id: string;
  domain: string;
  measurementType: string;
  statement: string;
  target: string | null;
  studentId: string;
  studentName: string;
  studentGrade: string | null;
};

async function loadGoals(): Promise<GoalRow[]> {
  const tenantId = await getActiveTenantId();
  const db = getDb();
  const rows = await db
    .select({
      id: goals.id,
      domain: goals.domain,
      measurementType: goals.measurementType,
      statement: goals.statement,
      target: goals.target,
      studentId: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      studentGrade: students.gradeLevel,
    })
    .from(goals)
    .innerJoin(iepVersions, eq(goals.iepVersionId, iepVersions.id))
    .innerJoin(ieps, eq(iepVersions.iepId, ieps.id))
    .innerJoin(students, eq(ieps.studentId, students.id))
    .where(
      and(
        eq(goals.tenantId, tenantId),
        eq(ieps.status, "active"),
        isNull(iepVersions.supersededAt),
      ),
    )
    .orderBy(asc(students.legalName), asc(sql`coalesce(${goals.displayOrder}, 2147483647)`), asc(goals.id));
  return rows.map((r) => ({
    id: r.id,
    domain: r.domain,
    measurementType: r.measurementType,
    statement: r.statement,
    target: r.target,
    studentId: r.studentId,
    studentName: r.preferredName || r.legalName,
    studentGrade: r.studentGrade,
  }));
}

export default async function GoalsIndexPage() {
  const rows = await loadGoals();

  // Group by student so the IEP context stays visible.
  const byStudent = new Map<
    string,
    { studentName: string; grade: string | null; goals: GoalRow[] }
  >();
  for (const g of rows) {
    const entry = byStudent.get(g.studentId) ?? {
      studentName: g.studentName,
      grade: g.studentGrade,
      goals: [],
    };
    entry.goals.push(g);
    byStudent.set(g.studentId, entry);
  }

  return (
    <main className="flex flex-1 flex-col gap-5 p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Goals</h2>
          <p className="text-sm text-muted-foreground">
            Every active goal across the caseload, grouped by student. Click
            any card to author or edit in the goal builder.
          </p>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">
          No active goals yet. Open a student from the{" "}
          <Link href="/students" className="text-primary hover:underline">
            caseload
          </Link>{" "}
          and use the <span className="font-medium">+ New goal</span> button on
          their Goals tab.
        </div>
      ) : (
        <ul className="flex flex-col gap-5">
          {Array.from(byStudent.entries()).map(([studentId, entry]) => (
            <li key={studentId}>
              <Card>
                <CardHeader className="flex-row items-center justify-between gap-2 pb-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Link
                      href={`/students/${studentId}`}
                      className="hover:underline"
                    >
                      {entry.studentName}
                    </Link>
                    {entry.grade ? (
                      <Badge variant="outline" className="font-normal">
                        Grade {entry.grade}
                      </Badge>
                    ) : null}
                  </CardTitle>
                  <Button
                    size="sm"
                    variant="ghost"
                    nativeButton={false}
                    render={
                      <Link href={`/goals/new?studentId=${studentId}`} />
                    }
                  >
                    <Plus className="size-3.5" />
                    New goal
                  </Button>
                </CardHeader>
                <CardContent>
                  <ul className="flex flex-col gap-1.5">
                    {entry.goals.map((g) => (
                      <li key={g.id}>
                        <Link
                          href={`/goals/${g.id}`}
                          className="flex items-start justify-between gap-3 rounded-md border border-transparent px-2 py-1.5 text-sm transition hover:border-border hover:bg-muted/40"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="mb-0.5 flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                              <Badge
                                variant="outline"
                                className="text-[10px] font-normal"
                              >
                                {g.domain}
                              </Badge>
                              <Badge
                                variant="outline"
                                className="text-[10px] font-normal"
                              >
                                {g.measurementType}
                              </Badge>
                            </div>
                            <p className="leading-snug">{g.statement}</p>
                            {g.target ? (
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                Target: {g.target}
                              </p>
                            ) : null}
                          </div>
                          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

// /students/[id] — student detail.
//
// Server-renders the full payload (header card, goals, supports, recent
// interactions, progress sparklines) via the shared getStudentDetail helper.
// The header card is a Client Component so eligibility/EB edits are inline
// and persistent via PATCH.

import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GuidancePanel } from "@/components/dashboard/guidance-panel";
import { Sparkline } from "@/components/dashboard/sparkline";
import { StudentHeaderCard } from "@/components/dashboard/student-header-card";
import { TexasFormDownload } from "@/components/exports/texas-form-download";
import {
  getStudentDetail,
  type StudentDetail,
} from "@/lib/queries/student-detail";

export const dynamic = "force-dynamic";

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const { studentId } = await params;
  const detail = await getStudentDetail(studentId);
  if (!detail) notFound();

  return (
    <main className="flex flex-1 flex-col gap-5 p-8">
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href="/students" />}
        >
          <ChevronLeft className="size-4" />
          Caseload
        </Button>
        <TexasFormDownload
          scope="student"
          id={detail.student.id}
          label="Texas form packet"
          ariaLabel="Download all Texas forms for this student as one PDF"
        />
      </div>

      <StudentHeaderCard student={detail.student} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
        <Tabs defaultValue="goals" className="flex flex-col gap-3">
          <TabsList>
            <TabsTrigger value="goals">
              Goals ({detail.goals.length})
            </TabsTrigger>
            <TabsTrigger value="supports">
              Supports ({detail.supports.length})
            </TabsTrigger>
            <TabsTrigger value="recent">
              Recent ({detail.recentInteractions.length})
            </TabsTrigger>
            <TabsTrigger value="progress">Progress</TabsTrigger>
          </TabsList>

          <TabsContent value="goals">
            <div className="mb-3 flex items-center justify-end">
              <Button
                size="sm"
                nativeButton={false}
                render={
                  <Link href={`/goals/new?studentId=${detail.student.id}`} />
                }
              >
                <Plus className="size-3.5" />
                New goal
              </Button>
            </div>
            <GoalsPanel goals={detail.goals} />
          </TabsContent>
          <TabsContent value="supports">
            <SupportsPanel supports={detail.supports} />
          </TabsContent>
          <TabsContent value="recent">
            <RecentPanel interactions={detail.recentInteractions} />
          </TabsContent>
          <TabsContent value="progress">
            <ProgressPanel progress={detail.progress} />
          </TabsContent>
        </Tabs>

        <div className="flex flex-col gap-4">
          <GuidancePanel
            context="student.eligibility"
            title="Eligibility guidance"
          />
          <GuidancePanel
            context="student.is_emergent_bilingual"
            title="EB rationale"
          />
        </div>
      </div>
    </main>
  );
}

function GoalsPanel({
  goals,
}: {
  goals: StudentDetail["goals"];
}) {
  if (goals.length === 0) {
    return (
      <EmptyCard message="No goals on this student's active IEP version yet. The goal builder lands in milestone 2; for now, run `npm run db:seed` to populate examples." />
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {goals.map((g) => (
        <li key={g.id} className="relative">
          <Link
            href={`/goals/${g.id}`}
            className="block rounded-lg border border-border bg-card p-4 text-sm transition hover:border-primary/60 hover:bg-muted/40"
          >
            <div className="mb-1 flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
              <Badge variant="outline">{g.domain}</Badge>
              <Badge variant="outline">{g.measurementType}</Badge>
            </div>
            <p className="text-sm leading-relaxed pr-10">{g.statement}</p>
            {g.target ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Target: {g.target}
              </p>
            ) : null}
          </Link>
          <div className="absolute right-3 top-3">
            <TexasFormDownload scope="goal" id={g.id} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function SupportsPanel({
  supports,
}: {
  supports: StudentDetail["supports"];
}) {
  if (supports.length === 0) {
    return (
      <EmptyCard message="No support obligations attached. The supports authoring UI lands in milestone 3 (drag-and-drop from /library)." />
    );
  }
  const grouped = supports.reduce<Record<string, typeof supports>>(
    (acc, s) => {
      (acc[s.supportType] ??= []).push(s);
      return acc;
    },
    {},
  );
  return (
    <div className="flex flex-col gap-4">
      {Object.entries(grouped).map(([type, items]) => (
        <section key={type}>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {type.replace(/_/g, " ")}
          </h4>
          <ul className="flex flex-col gap-2">
            {items.map((s) => (
              <li
                key={s.id}
                className="rounded-lg border border-border bg-card p-3 text-sm"
              >
                <p>{s.description}</p>
                {s.frequency || s.settingScope ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {[s.frequency, s.settingScope].filter(Boolean).join(" · ")}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function RecentPanel({
  interactions,
}: {
  interactions: StudentDetail["recentInteractions"];
}) {
  if (interactions.length === 0) {
    return (
      <EmptyCard message="No interactions logged yet. Open the capture surface at / to record one." />
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {interactions.map((i) => (
        <li
          key={i.id}
          className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2 text-sm"
        >
          <div className="flex items-baseline gap-2">
            <span className="text-xs text-muted-foreground">
              {new Date(i.capturedAt).toLocaleDateString()}
            </span>
            <span>
              {i.resultValue ??
                (i.resultTrialsCorrect !== null && i.resultTrialsTotal !== null
                  ? `${i.resultTrialsCorrect}/${i.resultTrialsTotal}`
                  : "—")}
            </span>
            <Badge variant="outline">{i.promptLevel}</Badge>
          </div>
          <div className="flex items-center gap-2">
            {i.setting ? (
              <span className="text-xs text-muted-foreground">{i.setting}</span>
            ) : null}
            <TexasFormDownload scope="interaction" id={i.id} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function ProgressPanel({
  progress,
}: {
  progress: StudentDetail["progress"];
}) {
  if (progress.length === 0) {
    return (
      <EmptyCard message="No goals to chart yet. Add goals first; sparklines populate as interactions accumulate." />
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {progress.map((p) => (
        <li key={p.goalId}>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">
                {p.statement}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-3">
              <span className="text-xs uppercase tracking-wide text-muted-foreground">
                {p.measurementType} · last 12 weeks
              </span>
              <Sparkline data={p.weeks} width={160} height={28} />
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}

function EmptyCard({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
      {message}
    </div>
  );
}

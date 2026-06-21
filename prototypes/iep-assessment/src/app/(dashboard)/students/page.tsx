// /students — caseload landing. Server-rendered: queries the DB directly
// via the shared getCaseload helper (the same helper /api/students uses).

import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  GraduationCap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CaseloadTable } from "@/components/dashboard/caseload-table";
import { getCaseloadWithMetrics } from "@/lib/queries/caseload";

export const dynamic = "force-dynamic";

export default async function StudentsPage() {
  const { rows, metrics } = await getCaseloadWithMetrics();

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Caseload</h2>
          <p className="text-sm text-muted-foreground">
            Students you support. Click any row to author goals, edit
            eligibility, or review interaction history.
          </p>
        </div>
        <Button nativeButton={false} render={<Link href="/students/new" />}>
          + New student
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          icon={<GraduationCap className="size-4" />}
          label="Active students"
          value={metrics.activeStudents}
          description="In your caseload"
        />
        <MetricTile
          icon={<CalendarDays className="size-4" />}
          label="Active goals"
          value={metrics.totalGoals}
          description="Across all students"
        />
        <MetricTile
          icon={<Activity className="size-4" />}
          label="Trending up (7d)"
          value={metrics.trendingUp}
          description="More logs vs. prior week"
        />
        <MetricTile
          icon={<AlertTriangle className="size-4" />}
          label={`Stale ≥ ${metrics.staleThresholdDays}d`}
          value={metrics.staleCount}
          description="Needs attention"
          highlight={metrics.staleCount > 0}
        />
      </div>

      <CaseloadTable rows={rows} />
    </main>
  );
}

function MetricTile({
  icon,
  label,
  value,
  description,
  highlight,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  description: string;
  highlight?: boolean;
}) {
  return (
    <Card className={highlight ? "border-amber-400" : undefined}>
      <CardHeader className="pb-2">
        <CardDescription className="flex items-center gap-1.5 text-xs uppercase tracking-wide">
          {icon}
          {label}
        </CardDescription>
        <CardTitle className="text-3xl">{value}</CardTitle>
      </CardHeader>
      <CardContent className="text-xs text-muted-foreground">
        {description}
      </CardContent>
    </Card>
  );
}

import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Card } from "@/components/ui/card";
import { PersonName } from "@/components/ui/person-name";
import { Button } from "@/components/ui/button";
import { Sparkline } from "@/components/ui/sparkline";
import { cn } from "@/lib/utils";
import { tierReviewRows, type Decision, type TierReviewRow } from "@/lib/sample/progress";
import { Heading } from "@/components/ui/heading";
import { SectionLabel } from "@/components/ui/section";

const DECISION: Record<
  Decision,
  { label: string; Icon: LucideIcon; chip: string; dot: string; spark: string; order: number }
> = {
  evaluate: {
    label: "Re-evaluate",
    Icon: AlertTriangle,
    chip: "border-status-overdue-border bg-status-overdue-surface text-status-overdue-fg",
    dot: "bg-status-overdue",
    spark: "text-status-overdue",
    order: 4,
  },
  escalate: {
    label: "Escalate",
    Icon: ArrowUpRight,
    chip: "border-status-warning-border bg-status-warning-surface text-status-warning-fg",
    dot: "bg-status-warning",
    spark: "text-status-warning",
    order: 3,
  },
  "step-down": {
    label: "Step down",
    Icon: ArrowDownRight,
    chip: "border-status-ok-border bg-status-ok-surface text-status-ok-fg",
    dot: "bg-status-ok",
    spark: "text-status-ok",
    order: 2,
  },
  continue: {
    label: "Continue",
    Icon: CheckCircle2,
    chip: "border-border bg-muted text-muted-foreground",
    dot: "bg-muted-foreground",
    spark: "text-primary",
    order: 1,
  },
};

const ORDER: Decision[] = ["escalate", "continue", "step-down", "evaluate"];

export default function TierReviewPage() {
  const rows = [...tierReviewRows].sort((a, b) => DECISION[b.decision].order - DECISION[a.decision].order);
  const counts = tierReviewRows.reduce<Record<Decision, number>>(
    (acc, r) => {
      acc[r.decision] += 1;
      return acc;
    },
    { escalate: 0, continue: 0, "step-down": 0, evaluate: 0 },
  );

  return (
    <Page>
      <PageHeader
        eyebrow="Caseload · Tier review"
        title="The decision room."
        description="One row per student. The data does its job; the team's job is to commit — continue, escalate, step down, or move toward a re-evaluation. Decisions made here flow back into the plan."
      />
      <PageBody>
        <Card size="sm" className="flex-row flex-wrap items-center gap-3 p-4">
          {ORDER.map((d) => {
            const meta = DECISION[d];
            return (
              <span key={d} className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-label", meta.chip)}>
                <meta.Icon className="size-3" strokeWidth={1.75} />
                <span className="font-mono font-medium">{counts[d]}</span>
                {meta.label}
              </span>
            );
          })}
          <span className="ml-auto inline-flex items-center gap-1.5 text-label text-muted-foreground">
            <Clock className="size-3" strokeWidth={1.75} />
            Last refreshed 8:42 am · 12 new probes since the last review
          </span>
        </Card>

        <ul className="space-y-4">
          {rows.map((row) => (
            <li key={row.studentId}>
              <DecisionRow row={row} />
            </li>
          ))}
        </ul>

        <Card size="sm" className="flex-row flex-wrap items-center gap-3 p-4">
          <Sparkles className="size-3.5 shrink-0 text-primary" strokeWidth={1.75} />
          <span className="text-label text-muted-foreground">
            Suggestions are read off the trend lines. The team always has the final call.
          </span>
          <Link href="/monitoring" className="ml-auto inline-flex items-center gap-1 text-label font-medium text-primary">
            Back to the caseload <ArrowRight className="size-3" strokeWidth={2} />
          </Link>
        </Card>
      </PageBody>
    </Page>
  );
}

function DecisionRow({ row }: { row: TierReviewRow }) {
  const meta = DECISION[row.decision];
  const first = row.series.data[0];
  const last = row.series.data[row.series.data.length - 1];

  return (
    <Card className="grid grid-cols-1 gap-0 overflow-hidden p-0 lg:grid-cols-[16rem_minmax(0,1fr)_15rem]">
      {/* Who */}
      <div className="flex flex-col justify-between gap-3 border-b border-border bg-surface-sunk px-4 py-4 lg:border-b-0 lg:border-r">
        <div>
          <div className="font-mono text-label text-muted-foreground">{row.caseNumber}</div>
          <Link
            href={`/monitoring/${row.studentId}`}
            className="mt-0.5 block text-body hover:underline"
          >
            <PersonName>{row.shortName}</PersonName>
          </Link>
          <div className="mt-0.5 text-label text-muted-foreground">
            {row.grade} · Tier {row.serviceTier} · {row.setting}
          </div>
          <div className="mt-2 text-label text-muted-foreground">
            On plan {row.daysOnPlan} days · need-intensity{" "}
            <span className="font-mono text-foreground">{row.needIntensity}</span>
          </div>
        </div>
        <div>
          <SectionLabel>
            {row.series.label}
          </SectionLabel>
          <Sparkline data={row.series.data} width={180} height={32} className={cn("mt-1", meta.spark)} />
          <div className="mt-0.5 font-mono text-micro text-muted-foreground">
            {first} → {last} {row.series.unit}
          </div>
        </div>
      </div>

      {/* What the data says */}
      <div className="px-4 py-4">
        <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-label font-medium", meta.chip)}>
          <meta.Icon className="size-3" strokeWidth={1.75} />
          {meta.label}
        </span>
        <Heading variant="card" className="mt-2 leading-snug">{row.headline}</Heading>
        <p className="mt-2 max-w-prose text-label leading-relaxed text-muted-foreground">{row.rationale}</p>
        <ul className="mt-3 space-y-1.5">
          {row.actions.map((a) => (
            <li key={a} className="flex items-start gap-2 text-label leading-relaxed text-foreground">
              <span aria-hidden className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", meta.dot)} />
              {a}
            </li>
          ))}
        </ul>
      </div>

      {/* Commit */}
      <div className="flex flex-col justify-between gap-3 border-t border-border px-4 py-4 lg:border-l lg:border-t-0">
        <div className="space-y-2">
          {ORDER.map((d) => {
            const dm = DECISION[d];
            const suggested = d === row.decision;
            return (
              <Button
                key={d}
                variant="outline"
                size="sm"
                className={cn("w-full justify-start", suggested && dm.chip)}
              >
                <dm.Icon className="size-3.5" strokeWidth={1.75} />
                {dm.label}
                {suggested ? (
                  <span className="ml-auto text-micro font-medium uppercase tracking-[0.12em]">Suggested</span>
                ) : null}
              </Button>
            );
          })}
        </div>
        <p className="text-micro leading-relaxed text-muted-foreground">
          Choose, then add a note. The decision flows into the plan log.
        </p>
      </div>
    </Card>
  );
}

import Link from "next/link";
import { ArrowRight, TrendingDown, TrendingUp } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui/stat-card";
import { PersonName } from "@/components/ui/person-name";
import { Card } from "@/components/ui/card";
import { MeterBar } from "@/components/ui/meter-bar";
import { Sparkline } from "@/components/ui/sparkline";
import { cn } from "@/lib/utils";
import {
  buildingStats,
  monitors,
  type StudentMonitor,
  type Vital,
} from "@/lib/sample/monitoring";
import { SectionLabel } from "@/components/ui/section";
import { Num } from "@/components/ui/num";

// Clinical read derived from the goal-level vitals, not the plan lifecycle:
// any abnormal vital → off-track, any warn vital → watch, else on-track. This
// is the signal a case manager scans the roster for.
type Health = "on-track" | "watch" | "off-track";

function healthOf(m: StudentMonitor): Health {
  if (m.abnormalCount > 0 || m.vitals.some((v) => v.tone === "abnormal")) {
    return "off-track";
  }
  if (m.vitals.some((v) => v.tone === "warn")) return "watch";
  return "on-track";
}

const HEALTH: Record<
  Health,
  { label: string; badge: string; spark: string }
> = {
  "on-track": {
    label: "On track",
    badge: "border-status-ok-border bg-status-ok-surface text-status-ok-fg",
    spark: "text-status-ok",
  },
  watch: {
    label: "Watch",
    badge:
      "border-status-warning-border bg-status-warning-surface text-status-warning-fg",
    spark: "text-status-warning",
  },
  "off-track": {
    label: "Off track",
    badge:
      "border-status-overdue-border bg-status-overdue-surface text-status-overdue-fg",
    spark: "text-status-overdue",
  },
};

// "208/240" → { value, max }; anything that isn't a ratio returns null.
function parseRatio(value: string): { value: number; max: number } | null {
  const m = value.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (!m) return null;
  return { value: Number(m[1]), max: Number(m[2]) };
}

export default function MonitoringPage() {
  const offTrack = monitors.filter((m) => healthOf(m) === "off-track").length;
  const watch = monitors.filter((m) => healthOf(m) === "watch").length;

  return (
    <Page>
      <PageHeader
        eyebrow="Caseload · Monitoring"
        title="Lincoln Elementary, this week."
        description="A goal-level read on every student on your caseload. Each card marks what's on track, what to watch, and what's drifting off the aim line — with a recent trend and the week's key metric."
      />
      <PageBody>
        <SummaryStrip offTrack={offTrack} watch={watch} />
        <div className="grid grid-cols-12 gap-4">
          {monitors.map((m) => (
            <StudentCard key={m.studentId} monitor={m} />
          ))}
        </div>
      </PageBody>
    </Page>
  );
}

function SummaryStrip({
  offTrack,
  watch,
}: {
  offTrack: number;
  watch: number;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <StatCard
        label="Caseload slots"
        value={buildingStats.totalSlots}
        sub={`${buildingStats.activeCases} active · ${buildingStats.draftCases} draft`}
      />
      <StatCard label="Active cases" value={buildingStats.activeCases} sub="Plans in service" />
      <StatCard label="Watch" value={watch} sub="Drifting toward the line" tone="warning" />
      <StatCard label="Off track" value={offTrack} sub="Need a tier-III look" tone="overdue" />
    </div>
  );
}

function StudentCard({ monitor }: { monitor: StudentMonitor }) {
  const health = healthOf(monitor);
  const meta = HEALTH[health];
  const series = monitor.trajectory[0];
  const trending = series ? series.data[series.data.length - 1] - series.data[0] : 0;
  const service = monitor.vitals
    .map((v) => ({ v, ratio: parseRatio(v.value) }))
    .find((x) => x.ratio !== null);
  const abnormal = monitor.vitals.find((v) => v.tone === "abnormal");

  return (
    <Card className="col-span-12 gap-0 overflow-hidden p-0 sm:col-span-6 xl:col-span-4">
      <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-mono text-label text-muted-foreground">
              {monitor.caseNumber}
            </span>
            <Link
              href={`/monitoring/${monitor.studentId}`}
              className="text-body hover:underline"
            >
              <PersonName>{monitor.shortName}</PersonName>
            </Link>
            <span className="text-label text-muted-foreground">· {monitor.grade}</span>
          </div>
          <p className="mt-0.5 text-label leading-relaxed text-muted-foreground">
            {monitor.planType} · {monitor.setting} · {monitor.daysOnPlan} days on plan
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Badge variant="outline" className={cn("font-normal", meta.badge)}>
            {meta.label}
          </Badge>
          <Badge
            variant="outline"
            className="font-mono text-micro font-normal text-muted-foreground"
          >
            Tier {monitor.serviceTier}
          </Badge>
        </div>
      </header>

      {series ? (
        <div className="flex items-end justify-between gap-4 px-4 py-3">
          <div className="min-w-0">
            <SectionLabel>
              {series.label}
            </SectionLabel>
            <div className="mt-1 flex items-baseline gap-1.5">
              <Num variant="stat">
                {series.data[series.data.length - 1]}
              </Num>
              <span className="text-label text-muted-foreground">{series.unit}</span>
              <span
                className={cn(
                  "ml-1 inline-flex items-center gap-0.5 text-label font-medium",
                  trending >= 0 ? "text-status-ok-fg" : "text-status-overdue-fg",
                )}
              >
                {trending >= 0 ? (
                  <TrendingUp className="size-3" strokeWidth={2} />
                ) : (
                  <TrendingDown className="size-3" strokeWidth={2} />
                )}
                {trending >= 0 ? "+" : ""}
                {Math.round(trending * 10) / 10}
              </span>
            </div>
            <div className="mt-0.5 text-label text-muted-foreground">
              aim {series.scale}
            </div>
          </div>
          <Sparkline data={series.data} className={cn("shrink-0", meta.spark)} />
        </div>
      ) : null}

      <div className="grid grid-cols-3 gap-x-4 gap-y-2.5 border-t border-border px-4 py-3">
        {monitor.vitals.slice(0, 6).map((v) => (
          <VitalCell key={v.label} vital={v} />
        ))}
      </div>

      {service?.ratio ? (
        <div className="border-t border-border px-4 py-3">
          <div className="flex items-baseline justify-between">
            <SectionLabel>
              {service.v.label} minutes
            </SectionLabel>
            <Num className="text-label text-foreground">
              {service.ratio.value}
              <span className="text-muted-foreground">/{service.ratio.max}</span>
            </Num>
          </div>
          <MeterBar value={service.ratio.value} max={service.ratio.max} className="mt-2" />
        </div>
      ) : null}

      {abnormal ? (
        <div className="flex items-start gap-2 border-t border-status-overdue-border bg-status-overdue-surface px-4 py-2 text-status-overdue-fg">
          <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-status-overdue" />
          <p className="text-label leading-relaxed">
            <span className="font-medium">Abnormal {abnormal.label}.</span> Trending
            off the aim line — consider a tier-III review or re-baseline this week.
          </p>
        </div>
      ) : null}

      <footer className="flex items-center justify-between border-t border-border px-4 py-2">
        <span className="text-label text-muted-foreground">{monitor.referralSource}</span>
        <Link
          href={`/monitoring/${monitor.studentId}`}
          className="inline-flex items-center gap-1 text-label font-medium text-primary"
        >
          Open monitor <ArrowRight className="size-3" strokeWidth={2} />
        </Link>
      </footer>
    </Card>
  );
}

const VITAL_TONE: Record<Vital["tone"], string> = {
  good: "text-foreground",
  warn: "text-status-warning-fg",
  abnormal: "text-status-overdue-fg",
  muted: "text-muted-foreground",
};

function VitalCell({ vital }: { vital: Vital }) {
  return (
    <div className="min-w-0">
      <div className="truncate text-micro text-muted-foreground">{vital.label}</div>
      <div className="mt-0.5 flex items-baseline gap-1">
        <Num className={cn("text-body font-medium", VITAL_TONE[vital.tone])}>
          {vital.value}
        </Num>
        {vital.unit ? (
          <span className="text-micro text-muted-foreground">{vital.unit}</span>
        ) : null}
      </div>
    </div>
  );
}

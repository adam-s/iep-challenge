import { ArrowDownToLine, Clock, Gauge } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Heading } from "@/components/ui/heading";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui/stat-card";
import { Timestamp } from "@/components/ui/timestamp";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/datetime";
import {
  behaviorIncidents,
  behaviorSummary,
  type BehaviorIncident,
  type BehaviorIntensity,
} from "@/lib/sample/logs";
import { IncidentForm } from "./_components/incident-form";
import { SectionLabel } from "@/components/ui/section";

export default function BehaviorLogPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Logs · Behavior"
        title="An incident, in a minute."
        description="Three boxes — what happened before, what happened, what happened next — plus the basics. The behavior column on monitoring reads from here."
        actions={
          <Button variant="outline">
            <ArrowDownToLine strokeWidth={1.75} />
            Export this week
          </Button>
        }
      />
      <PageBody>
        <SummaryStrip />
        <IncidentForm />
        <RecentIncidents incidents={behaviorIncidents} />
        <PrivacyFootnote />
      </PageBody>
    </Page>
  );
}

function SummaryStrip() {
  const { todayCount, weekCount, studentsAffected, assessmentInProgress } = behaviorSummary;
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <StatCard label="Today" value={todayCount} sub="incidents" />
      <StatCard label="This week" value={weekCount} sub="incidents" />
      <StatCard label="Students" value={studentsAffected} sub="affected" />
      <StatCard
        label="Assessment in progress"
        value={1}
        sub={assessmentInProgress}
        tone="warning"
      />
    </div>
  );
}

function RecentIncidents({ incidents }: { incidents: BehaviorIncident[] }) {
  return (
    <section>
      <header className="flex items-baseline justify-between">
        <Heading variant="section">
          Recent — context for the trend
        </Heading>
        <span className="text-label text-muted-foreground">Last 7 days</span>
      </header>
      <ul className="mt-3 space-y-3">
        {incidents.map((i) => (
          <li key={i.id}>
            <IncidentCard incident={i} />
          </li>
        ))}
      </ul>
    </section>
  );
}

// Intensity reads as a tone, not just a number — a 4-5 deserves visual weight.
function intensityTone(n: BehaviorIntensity): string {
  if (n >= 4) return "border-status-overdue-border bg-status-overdue-surface text-status-overdue-fg";
  if (n === 3) return "border-status-warning-border bg-status-warning-surface text-status-warning-fg";
  return "border-border text-muted-foreground";
}

function IncidentCard({ incident }: { incident: BehaviorIncident }) {
  return (
    <Card className="gap-0 p-0">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border px-4 py-3">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-body font-medium text-foreground">
            {incident.studentShortName}
          </span>
          <span className="text-label text-muted-foreground">{incident.setting}</span>
        </div>
        <div className="flex items-center gap-2 text-label text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3" strokeWidth={1.75} />
            {incident.durationMinutes} min
          </span>
          <span>·</span>
          <Badge
            variant="outline"
            className={cn("gap-1 font-normal", intensityTone(incident.intensity))}
          >
            <Gauge className="size-3" strokeWidth={1.75} />
            Intensity {incident.intensity}
          </Badge>
          <span>·</span>
          <Timestamp variant="inline">{formatDateTime(incident.at, { weekday: true })}</Timestamp>
        </div>
      </header>
      <div className="grid grid-cols-1 gap-3 px-4 py-4 md:grid-cols-3">
        <AbcQuote letter="A" label="Antecedent" body={incident.antecedent} />
        <AbcQuote letter="B" label="Behavior" body={incident.behavior} />
        <AbcQuote letter="C" label="Consequence" body={incident.consequence} />
      </div>
      {incident.tags.length ? (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border bg-surface-sunk px-4 py-2">
          {incident.tags.map((t) => (
            <Badge key={t} variant="outline" className="font-normal text-muted-foreground">
              {t}
            </Badge>
          ))}
          <span className="text-label text-muted-foreground">
            · observed by {incident.observer}
          </span>
        </div>
      ) : null}
    </Card>
  );
}

function AbcQuote({
  letter,
  label,
  body,
}: {
  letter: string;
  label: string;
  body: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface-sunk p-3">
      <div className="flex items-center gap-2">
        <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-surface-accent text-micro font-semibold text-primary">
          {letter}
        </span>
        <SectionLabel>
          {label}
        </SectionLabel>
      </div>
      <p className="mt-2 text-body leading-relaxed text-foreground">{body}</p>
    </div>
  );
}

function PrivacyFootnote() {
  return (
    <p className="max-w-2xl text-label leading-relaxed text-muted-foreground">
      Incident records live in the student&apos;s plan file. They become evidence for a functional
      assessment if one is opened, and they roll into the behavior column on monitoring. Use
      observable, person-first language — what you saw, not what you concluded.
    </p>
  );
}


import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  CircleCheck,
  Clock,
  PauseCircle,
  Plus,
  Sparkles,
  Timer,
} from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Columns, Rail } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Num } from "@/components/ui/num";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MeterBar } from "@/components/ui/meter-bar";
import { Timestamp } from "@/components/ui/timestamp";
import { formatTime } from "@/lib/datetime";
import { StatCard } from "@/components/ui/stat-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  adherenceChecks,
  nextPlanned,
  serviceSessions,
  serviceSummary,
  serviceWeek,
  serviceWeekDays,
  todayLabel,
  weekLabel,
  type AdherenceCheck,
  type ServiceCell,
  type ServiceSession,
} from "@/lib/sample/logs";
import { Heading } from "@/components/ui/heading";
import { SectionLabel } from "@/components/ui/section";

const todayPrefix = "2026-05-14";

export default function ServiceLogPage() {
  const todays = serviceSessions.filter((s) => s.startsAt.startsWith(todayPrefix));
  const pct = Math.round((serviceSummary.weekDelivered / serviceSummary.weekPlanned) * 100);

  return (
    <Page>
      <PageHeader
        eyebrow="Today · Service log"
        title="Log a session. Or four."
        description="Confirm today's planned sessions, then jump to make-ups. The service-minutes column on monitoring reads from here."
        actions={
          <Button>
            <Plus strokeWidth={2} />
            Log a session
          </Button>
        }
      />
      <PageBody>
        <SummaryStrip pct={pct} />
        <AdherenceBand />

        <Columns preset="main-rail" className="[--rail-w:21rem]">
          <main className="min-w-0 space-y-4">
            <TodayQueue sessions={todays} />
            <WeekGrid />
          </main>
          <Rail>
            <QuickEntry />
            <FidelityCard pct={pct} />
          </Rail>
        </Columns>

        <MakeUpFooter />
      </PageBody>
    </Page>
  );
}

function SummaryStrip({ pct }: { pct: number }) {
  const { weekPlanned, weekDelivered, weekOwed, studentsServedToday, caseloadSize } =
    serviceSummary;
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <StatCard label="Week planned" value={weekPlanned} unit="min" sub="across caseload" />
      <StatCard
        label="Delivered"
        value={weekDelivered}
        unit="min"
        sub={`${pct}% of plan`}
        tone="ok"
      />
      <StatCard
        label="Owed"
        value={weekOwed}
        unit="min"
        sub={weekOwed > 0 ? "schedule a make-up" : "all caught up"}
        tone={weekOwed > 0 ? "warning" : "ok"}
      />
      <StatCard
        label="Students today"
        value={studentsServedToday}
        sub={`of ${caseloadSize} on caseload`}
      />
    </div>
  );
}

// Plan adherence — frequency / duration / location, the three commitments a
// service line makes. A dot tone per check; this is what OBL fidelity reads.
function AdherenceBand() {
  return (
    <Card className="gap-0 p-0">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <SectionLabel>
          Plan adherence · this week
        </SectionLabel>
        <SectionLabel>
          Frequency · Duration · Location
        </SectionLabel>
      </header>
      <ul className="grid grid-cols-1 divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
        {adherenceChecks.map((c) => (
          <li key={c.label}>
            <AdherenceRow check={c} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

function AdherenceRow({ check }: { check: AdherenceCheck }) {
  return (
    <div className="flex items-baseline gap-3 px-4 py-3 text-label">
      <span
        aria-hidden
        className={cn(
          "mt-1.5 size-1.5 shrink-0 rounded-full",
          check.met ? "bg-status-ok" : "bg-status-overdue",
        )}
      />
      <span className="w-20 shrink-0 text-muted-foreground">{check.label}</span>
      <span className="text-foreground">{check.value}</span>
    </div>
  );
}

function TodayQueue({ sessions }: { sessions: ServiceSession[] }) {
  const planned = sessions.filter((s) => s.status === "planned");
  const done = sessions.filter((s) => s.status !== "planned");
  const ordered = [...done, ...planned];
  return (
    <Card className="gap-0 p-0">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <div>
          <Heading variant="card">
            Today&apos;s sessions
          </Heading>
          <p className="text-label text-muted-foreground">
            <Timestamp variant="inline">{todayLabel}</Timestamp> · {sessions.length} planned · {done.length} logged
          </p>
        </div>
        <Button variant="outline" size="sm">
          <CalendarDays strokeWidth={1.75} />
          Week view
        </Button>
      </header>
      <ul className="divide-y divide-border">
        {ordered.map((s) => (
          <li key={s.id}>
            <SessionRow session={s} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

const SESSION_TONE = {
  logged: { Icon: CircleCheck, label: "Logged", fg: "text-status-ok-fg", row: "" },
  missed: {
    Icon: PauseCircle,
    label: "Make-up owed",
    fg: "text-status-overdue-fg",
    row: "bg-status-overdue-surface/40",
  },
  "make-up": { Icon: Timer, label: "Make-up", fg: "text-primary", row: "bg-surface-accent" },
  planned: { Icon: Clock, label: "Planned", fg: "text-muted-foreground", row: "" },
} as const;

function SessionRow({ session }: { session: ServiceSession }) {
  const tone = SESSION_TONE[session.status];
  return (
    <div className={cn("flex items-center gap-3 px-4 py-3", tone.row)}>
      <Timestamp className="w-14">{formatTime(session.startsAt)}</Timestamp>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <span className="text-body font-medium text-foreground">
            {session.studentShortName}
          </span>
          <span className="text-label text-muted-foreground">{session.service}</span>
          <Badge variant="outline" className="font-normal text-muted-foreground">
            {session.setting}
          </Badge>
        </div>
        {session.notes ? (
          <p className="mt-0.5 text-label leading-relaxed text-muted-foreground">
            {session.notes}
          </p>
        ) : null}
      </div>
      <div className="shrink-0 text-right">
        <Num className={cn("block text-body", tone.fg)}>
          {session.minutesDelivered !== undefined
            ? `${session.minutesDelivered} / ${session.minutesPlanned}`
            : `· / ${session.minutesPlanned}`}
          <span className="ml-1 text-micro text-muted-foreground">min</span>
        </Num>
        <div className={cn("mt-0.5 inline-flex items-center gap-1 text-label", tone.fg)}>
          <tone.Icon className="size-3" strokeWidth={1.75} />
          {tone.label}
        </div>
      </div>
      {session.status === "planned" ? (
        <Button size="sm" className="shrink-0">
          Log now
          <ArrowRight strokeWidth={2} />
        </Button>
      ) : null}
    </div>
  );
}

function WeekGrid() {
  return (
    <Card className="gap-0 p-0">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <Heading variant="card" as="h2">This week — at a glance</Heading>
        <span className="text-label text-muted-foreground"><Timestamp variant="inline">{weekLabel}</Timestamp></span>
      </header>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="sticky left-0 z-10 bg-card">
              Student
            </TableHead>
            {serviceWeekDays.map((d) => (
              <TableHead
                key={d}
                className="text-center"
              >
                {d}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {serviceWeek.map((row) => (
            <TableRow key={row.studentShortName} className="hover:bg-transparent">
              <TableCell className="sticky left-0 z-10 bg-card">
                <div className="text-body font-medium text-foreground">
                  {row.studentShortName}
                </div>
                <div className="text-micro text-muted-foreground">{row.service}</div>
              </TableCell>
              {serviceWeekDays.map((d) => (
                <TableCell key={d} className="px-1.5 py-1.5">
                  <GridCell value={row.cells[d]} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

// One grid cell: delivered minutes, a missed/owed flag, a make-up, or empty.
function GridCell({ value }: { value: ServiceCell }) {
  if (value === null) {
    return (
      <div className="flex h-9 items-center justify-center rounded-md bg-surface-sunk text-label text-muted-foreground">
        —
      </div>
    );
  }
  if (value === "missed") {
    return (
      <div className="flex h-9 items-center justify-center rounded-md border border-status-overdue-border bg-status-overdue-surface text-label font-medium text-status-overdue-fg">
        Owed
      </div>
    );
  }
  if (value === "make-up") {
    return (
      <div className="flex h-9 items-center justify-center rounded-md border border-status-info-border bg-status-info-surface text-label font-medium text-status-info-fg">
        Make-up
      </div>
    );
  }
  return (
    <Num className="flex h-9 items-center justify-center rounded-md border border-status-ok-border bg-status-ok-surface text-body text-status-ok-fg">
      {value}
    </Num>
  );
}

function QuickEntry() {
  const next = nextPlanned;
  return (
    <Card size="sm" tone="accent" className="gap-0 p-0">
      <header className="px-4 pb-3 pt-4">
        <SectionLabel tone="accent" className="inline-flex items-center gap-1.5">
          <Sparkles className="size-3.5" strokeWidth={1.75} />
          Quick entry
        </SectionLabel>
        <Heading variant="card" className="mt-1">Log the next one</Heading>
        <p className="text-label text-muted-foreground">Pre-filled from your schedule.</p>
      </header>
      <div className="space-y-3 px-4 pb-4">
        <PickerField label="Student" value={next?.studentShortName ?? "Inés D."} />
        <PickerField label="Service" value={next?.service ?? "Resource room · math"} />
        <div className="grid grid-cols-2 gap-2">
          <PickerField label="Setting" value={next?.setting ?? "Resource room"} />
          <Field label="Minutes">
            <Input
              type="number"
              defaultValue={next?.minutesPlanned ?? 45}
              className="font-mono tabular-nums"
            />
          </Field>
        </div>
        <Field label="Notes (optional)">
          <Textarea
            rows={2}
            placeholder="What did the session focus on?"
            className="resize-none text-body"
          />
        </Field>
        <Button className="w-full">
          <CircleCheck strokeWidth={1.75} />
          Log session
        </Button>
      </div>
    </Card>
  );
}

function PickerField({ label, value }: { label: string; value: string }) {
  return (
    <Field label={label}>
      <div className="flex h-8 items-center justify-between rounded-lg border border-input bg-card px-2 text-body text-foreground">
        <span className="truncate">{value}</span>
        <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
      </div>
    </Field>
  );
}

function FidelityCard({ pct }: { pct: number }) {
  return (
    <Card size="sm" className="gap-0 p-0">
      <header className="border-b border-border px-4 py-3">
        <SectionLabel>
          Weekly fidelity
        </SectionLabel>
      </header>
      <div className="px-4 py-4">
        <div className="flex items-baseline justify-between text-label">
          <span className="text-muted-foreground">Delivered vs. planned</span>
          <Num className="text-foreground">{pct}%</Num>
        </div>
        <MeterBar
          value={serviceSummary.weekDelivered}
          max={serviceSummary.weekPlanned}
          className="mt-1.5"
        />
        <p className="mt-3 text-label leading-relaxed text-muted-foreground">
          {serviceSummary.weekOwed} minutes owed across the caseload. One short period and one
          snow-day cycle to recover.
        </p>
      </div>
    </Card>
  );
}

function MakeUpFooter() {
  return (
    <Card className="flex flex-row flex-wrap items-center justify-between gap-3 border-status-overdue-border/60 p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-status-overdue-surface text-status-overdue-fg">
          <Clock className="size-3.5" strokeWidth={1.75} />
        </span>
        <div>
          <div className="text-body font-medium text-foreground">
            {serviceSummary.weekOwed} minutes of make-up owed this week
          </div>
          <p className="mt-0.5 text-label text-muted-foreground">
            Most from Tuesday&apos;s snow-day short period. Friday&apos;s open block covers most
            of it.
          </p>
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        className="border-status-overdue-border bg-card text-status-overdue-fg"
      >
        Schedule make-ups
        <ArrowRight strokeWidth={2} />
      </Button>
    </Card>
  );
}

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  TrendingUp,
  Users,
} from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Num } from "@/components/ui/num";
import { StatCard } from "@/components/ui/stat-card";
import { Sparkline } from "@/components/ui/sparkline";
import { Timestamp } from "@/components/ui/timestamp";
import { cn } from "@/lib/utils";
import {
  activity,
  evaluationsSeven,
  kpis,
  upcomingDeadlines,
} from "@/lib/sample/dashboard";
import { SectionLabel } from "@/components/ui/section";
import { Heading } from "@/components/ui/heading";

export default function OverviewPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Dashboard · Overview"
        title="This morning, at a glance."
        description="One hero card carries the headline; the satellites give you the next thing to do."
      />
      <PageBody>
        <div className="grid grid-cols-12 gap-4">
          <HeroCard />
          <StatCard className="col-span-12 sm:col-span-6 lg:col-span-3" label="Drafts in flight" value={kpis.draftsInFlight} sub="3 due this week" icon={FileText} />
          <StatCard className="col-span-12 sm:col-span-6 lg:col-span-3" label="Overdue items" value={kpis.overdueItems} sub="oldest: 4 days" icon={Clock} tone="overdue" />
          <StatCard className="col-span-12 sm:col-span-6 lg:col-span-3" label="Compliance" value={`${kpis.complianceRate}%`} sub="↑ 1 vs last month" icon={CheckCircle2} tone="ok" />
          <StatCard className="col-span-12 sm:col-span-6 lg:col-span-3" label="New referrals" value={kpis.newReferrals} sub="2 awaiting intake" icon={Users} />
          <UpcomingCard />
          <ActivityCard />
        </div>
      </PageBody>
    </Page>
  );
}

function HeroCard() {
  return (
    <Card className="col-span-12 p-6 lg:col-span-9">
      <div className="flex items-start justify-between gap-6">
        <div>
          <SectionLabel tone="accent">
            Active caseload
          </SectionLabel>
          <div className="mt-1 flex items-baseline gap-3">
            <Num variant="hero">{kpis.activeCaseload}</Num>
            <span className="text-body text-muted-foreground">students</span>
            <Badge
              variant="outline"
              className="ml-auto gap-1 border-status-ok-border bg-status-ok-surface font-normal text-status-ok-fg"
            >
              <TrendingUp className="size-3" strokeWidth={2} />
              +3 since April
            </Badge>
          </div>
          <p className="mt-3 max-w-md text-body leading-relaxed text-muted-foreground">
            Lincoln Elementary · grade K–5. Two new referrals this week; one
            evaluation closing Friday.
          </p>
        </div>
        <div className="hidden md:block">
          <SectionLabel>
            7-day evaluations
          </SectionLabel>
          <Sparkline data={evaluationsSeven} className="mt-2" />
        </div>
      </div>
    </Card>
  );
}

function UpcomingCard() {
  return (
    <Card className="col-span-12 gap-0 overflow-hidden p-0 lg:col-span-7">
      <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div>
          <Heading variant="card">Coming up</Heading>
          <p className="text-label text-muted-foreground">Next deadlines across the caseload</p>
        </div>
        <Link href="/dashboards/overview" className="inline-flex items-center gap-1 text-label font-medium text-primary">
          See all <ArrowRight className="size-3" strokeWidth={2} />
        </Link>
      </header>
      <ul className="divide-y divide-border">
        {upcomingDeadlines.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="min-w-0">
              <Link href={`/students/${s.id}`} className="text-body font-medium text-foreground hover:underline">
                {s.shortName}
              </Link>
              <div className="text-label text-muted-foreground">
                {s.label} · {s.planType}
              </div>
            </div>
            <Timestamp>{s.day}</Timestamp>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ActivityCard() {
  return (
    <Card className="col-span-12 gap-0 overflow-hidden p-0 lg:col-span-5">
      <header className="border-b border-border px-4 py-3">
        <Heading variant="card">Recent activity</Heading>
        <p className="text-label text-muted-foreground">Across your caseload</p>
      </header>
      <ol className="divide-y divide-border">
        {activity.map((e) => (
          <li key={e.id} className="flex items-baseline gap-3 px-4 py-2">
            <span className="min-w-0 flex-1 text-label leading-relaxed text-foreground">
              <span className="font-medium">{e.actorInitials}</span>{" "}
              <span className="text-muted-foreground">{e.verb}</span> {e.object}
              {e.context ? <span className="text-muted-foreground"> · {e.context}</span> : null}
            </span>
            <Timestamp className="ml-auto">{e.when}</Timestamp>
          </li>
        ))}
      </ol>
    </Card>
  );
}

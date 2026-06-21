import Link from "next/link";
import { ArrowRight, TrendingUp, AlarmClock, Users, FileText, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { MiniSparkline } from "@/components/charts/sparkline";
import {
  audit,
  kpis,
  sparklineSeven,
  students,
  tasks,
} from "@/lib/sample-data";
import { formatRelativeDate, formatShortDay } from "@/lib/format";

export default function OverviewPage() {
  const upcoming = students
    .filter((s) => s.nextDeadline)
    .slice(0, 5)
    .sort((a, b) =>
      a.nextDeadline.date < b.nextDeadline.date ? -1 : 1,
    );
  return (
    <div>
      <PageHeader
        eyebrow="Dashboard · Overview"
        title="This morning, at a glance."
        description="One hero card carries the headline; the satellites give you the next thing to do."
      />
      <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-8">
        <div className="grid grid-cols-12 gap-4">
          <HeroCard />
          <SatelliteTile
            label="Drafts in flight"
            value={kpis.draftsInFlight.toString()}
            sub="3 due this week"
            Icon={FileText}
            className="col-span-12 sm:col-span-6 lg:col-span-3"
          />
          <SatelliteTile
            label="Overdue items"
            value={kpis.overdueItems.toString()}
            sub="oldest: 4 days"
            Icon={AlarmClock}
            tone="warn"
            className="col-span-12 sm:col-span-6 lg:col-span-3"
          />
          <SatelliteTile
            label="Compliance"
            value={`${kpis.complianceRate}%`}
            sub="↑ 1 vs last month"
            Icon={CheckCircle2}
            tone="good"
            className="col-span-12 sm:col-span-6 lg:col-span-3"
          />
          <SatelliteTile
            label="New referrals"
            value={kpis.newReferrals.toString()}
            sub="2 awaiting intake"
            Icon={Users}
            className="col-span-12 sm:col-span-6 lg:col-span-3"
          />
          <UpcomingCard items={upcoming} />
          <ActivityCard />
        </div>
      </div>
    </div>
  );
}

function HeroCard() {
  return (
    <section
      className="col-span-12 rounded-lg border bg-white p-6 lg:col-span-9"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="flex items-start justify-between gap-6">
        <div>
          <div
            className="text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-accent)" }}
          >
            Active caseload
          </div>
          <div className="mt-1 flex items-baseline gap-3">
            <span
              className="font-mono font-semibold tracking-tight"
              style={{ fontSize: 48, color: "var(--shell-ink)", letterSpacing: -1 }}
            >
              {kpis.activeCaseload}
            </span>
            <span className="text-sm" style={{ color: "var(--shell-muted)" }}>
              students
            </span>
            <span
              className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs"
              style={{ background: "rgba(58, 142, 96, 0.12)", color: "#1f6f44" }}
            >
              <TrendingUp size={11} strokeWidth={2} />
              +3 since April
            </span>
          </div>
          <p
            className="mt-3 max-w-md text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            Lincoln Elementary · grade K–5. Two new referrals this week; one
            evaluation closing Friday.
          </p>
        </div>
        <div className="hidden md:block">
          <div
            className="text-[10px] font-medium uppercase tracking-[0.12em]"
            style={{ color: "var(--shell-muted)" }}
          >
            7-day evaluations
          </div>
          <div className="mt-1">
            <MiniSparkline data={sparklineSeven} width={144} height={44} />
          </div>
        </div>
      </div>
    </section>
  );
}

function SatelliteTile({
  label,
  value,
  sub,
  Icon,
  tone,
  className,
}: {
  label: string;
  value: string;
  sub?: string;
  Icon: typeof Users;
  tone?: "good" | "warn";
  className?: string;
}) {
  const toneColor =
    tone === "good" ? "#1f6f44" : tone === "warn" ? "#c4564a" : "var(--shell-ink)";
  return (
    <section
      className={`rounded-lg border bg-white p-4 ${className ?? ""}`}
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="flex items-center justify-between">
        <span
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          {label}
        </span>
        <Icon size={14} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
      </div>
      <div
        className="mt-2 font-mono font-semibold tracking-tight"
        style={{ fontSize: 24, color: toneColor }}
      >
        {value}
      </div>
      {sub ? (
        <div className="mt-1 text-xs" style={{ color: "var(--shell-muted)" }}>
          {sub}
        </div>
      ) : null}
    </section>
  );
}

function UpcomingCard({
  items,
}: {
  items: Array<{ id: string; shortName: string; planType: string; nextDeadline: { label: string; date: string } }>;
}) {
  return (
    <section
      className="col-span-12 rounded-lg border bg-white lg:col-span-7"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center justify-between gap-2 px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div>
          <h3 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
            Coming up
          </h3>
          <p className="text-xs" style={{ color: "var(--shell-muted)" }}>
            Next deadlines across the caseload
          </p>
        </div>
        <Link
          href="/dashboards/ops"
          className="inline-flex items-center gap-1 text-xs font-medium"
          style={{ color: "var(--shell-accent)" }}
        >
          See all <ArrowRight size={12} strokeWidth={2} />
        </Link>
      </header>
      <ul>
        {items.map((s) => (
          <li
            key={s.id}
            className="flex items-center justify-between gap-4 px-5 py-3"
            style={{ borderBottom: "1px solid var(--shell-hairline)" }}
          >
            <div className="min-w-0">
              <Link
                href={`/students/${s.id}`}
                className="text-sm font-medium hover:underline"
                style={{ color: "var(--shell-ink)" }}
              >
                {s.shortName}
              </Link>
              <div className="text-xs" style={{ color: "var(--shell-muted)" }}>
                {s.nextDeadline.label} · {s.planType}
              </div>
            </div>
            <span
              className="font-mono text-xs shrink-0"
              style={{ color: "var(--shell-ink)" }}
            >
              {formatShortDay(s.nextDeadline.date)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ActivityCard() {
  return (
    <section
      className="col-span-12 rounded-lg border bg-white lg:col-span-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <h3 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          Recent activity
        </h3>
        <p className="text-xs" style={{ color: "var(--shell-muted)" }}>
          Across your caseload
        </p>
      </header>
      <ol className="px-5 py-2">
        {audit.slice(0, 6).map((e) => (
          <li
            key={e.id}
            className="flex items-baseline gap-3 py-2"
            style={{ borderBottom: "1px dashed var(--shell-hairline)" }}
          >
            <span
              className="font-mono text-[10px] shrink-0"
              style={{ color: "var(--shell-muted)", width: 64 }}
            >
              {formatRelativeDate(e.at)}
            </span>
            <span className="text-xs leading-relaxed" style={{ color: "var(--shell-ink)" }}>
              <span className="font-medium">{e.actorInitials}</span>{" "}
              <span style={{ color: "var(--shell-muted)" }}>{e.verb}</span>{" "}
              <span>{e.object}</span>
              {e.context ? (
                <span style={{ color: "var(--shell-muted)" }}> · {e.context}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

// Service-delivery log — fast entry. Top: today's planned sessions
// queued up for one-tap confirmation. Middle: weekly grid of delivered
// vs planned minutes per student. Right: quick-entry form (autofilled
// from the next session). Footer: weekly fidelity bar + make-up
// shortcut. The upstream source of the "Service min" vital that the
// monitoring caseload card renders.

import {
  AlarmClock,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock,
  PauseCircle,
  Plus,
  Sparkles,
  Timer,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import {
  serviceSessions,
  serviceSummary,
  type ServiceSession,
} from "@/lib/sample-data";

export default function ServiceLogPage() {
  const today = "2026-05-14";
  const todays = serviceSessions.filter((s) => s.startsAt.startsWith(today));
  const nextPlanned = todays.find((s) => s.status === "planned");
  return (
    <div>
      <PageHeader
        eyebrow="Today · Service log"
        title="Log a session. Or four."
        description="The fastest way in: confirm today's planned sessions, then jump to make-ups. The minutes column on monitoring reads from here."
        actions={
          <button
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            <Plus size={13} strokeWidth={2} />
            Log a session
          </button>
        }
      />
      <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-6">
        <SummaryStrip />
        <FidelityCheckBand />
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <TodayQueue sessions={todays} />
          <SidePanel next={nextPlanned} />
        </div>
        <WeekGrid />
        <MakeUpFooter />
      </div>
    </div>
  );
}

function SummaryStrip() {
  const pct = Math.round(
    (serviceSummary.weekDelivered / serviceSummary.weekPlanned) * 100,
  );
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="grid grid-cols-2 md:grid-cols-4">
        <Cell
          label="Week planned"
          value={`${serviceSummary.weekPlanned}`}
          sub="min across caseload"
        />
        <Cell
          divided
          label="Delivered"
          value={`${serviceSummary.weekDelivered}`}
          sub={`${pct}% of plan`}
          tone="good"
        />
        <Cell
          divided
          label="Owed"
          value={`${serviceSummary.weekOwed}`}
          sub="min — schedule make-up"
          tone={serviceSummary.weekOwed > 0 ? "warn" : undefined}
        />
        <Cell
          divided
          label="Students today"
          value={`${serviceSummary.studentsServedToday}`}
          sub="5 of 7 on caseload"
        />
      </div>
    </section>
  );
}

function Cell({
  label,
  value,
  sub,
  divided,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  divided?: boolean;
  tone?: "good" | "warn";
}) {
  const color = tone === "good" ? "#1f6f44" : tone === "warn" ? "#8a342a" : "var(--shell-ink)";
  return (
    <div
      className="px-5 py-4"
      style={{
        borderLeft: divided ? "1px solid var(--shell-hairline)" : "none",
      }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </div>
      <div className="mt-1 font-mono text-2xl font-semibold tabular-nums" style={{ color }}>
        {value}
        <span className="ml-1 text-xs" style={{ color: "var(--shell-muted)" }}>
          min
        </span>
      </div>
      {sub ? (
        <div className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
          {sub}
        </div>
      ) : null}
    </div>
  );
}

function TodayQueue({ sessions }: { sessions: ServiceSession[] }) {
  const planned = sessions.filter((s) => s.status === "planned");
  const completed = sessions.filter((s) => s.status === "logged" || s.status === "missed");
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center justify-between px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div>
          <h2
            className="text-[15px] font-semibold tracking-tight"
            style={{ color: "var(--shell-ink)" }}
          >
            Today's sessions
          </h2>
          <p className="text-xs" style={{ color: "var(--shell-muted)" }}>
            Thursday, May 14 · {sessions.length} planned · {completed.length} logged
          </p>
        </div>
        <button
          className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          <CalendarDays size={11} strokeWidth={1.75} />
          Open week view
        </button>
      </header>
      <ul>
        {[...completed, ...planned].map((s, i) => (
          <li
            key={s.id}
            style={{
              borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
            <SessionRow session={s} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function SessionRow({ session }: { session: ServiceSession }) {
  const status = sessionStatus(session);
  return (
    <div
      className="flex items-center gap-3 px-5 py-3"
      style={{ background: status.bg }}
    >
      <span
        className="font-mono text-xs shrink-0"
        style={{ color: "var(--shell-muted)", width: 56 }}
      >
        {formatTime(session.startsAt)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <span className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
            {session.studentShortName}
          </span>
          <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
            {session.service}
          </span>
          <span
            className="rounded-md border px-1.5 py-0.5 text-[10px]"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-muted)",
            }}
          >
            {session.setting}
          </span>
        </div>
        {session.notes ? (
          <p
            className="mt-1 text-xs leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            {session.notes}
          </p>
        ) : null}
      </div>
      <div className="text-right shrink-0">
        <div className="font-mono text-sm tabular-nums" style={{ color: status.fg }}>
          {session.minutesDelivered !== undefined
            ? `${session.minutesDelivered} / ${session.minutesPlanned}`
            : `· / ${session.minutesPlanned}`}
          <span className="ml-1 text-[10px]" style={{ color: "var(--shell-muted)" }}>
            min
          </span>
        </div>
        <div
          className="mt-0.5 inline-flex items-center gap-1 text-[11px]"
          style={{ color: status.fg }}
        >
          <status.Icon size={11} strokeWidth={1.75} />
          {status.label}
        </div>
      </div>
      {session.status === "planned" ? (
        <button
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          Log now
          <ArrowRight size={11} strokeWidth={2} />
        </button>
      ) : null}
    </div>
  );
}

function FidelityCheckBand() {
  // Catalog affordance for the F/D/L validator the lift would wire to
  // OBL-023 (frequency / duration / location per service line).
  const checks: { label: string; value: string; ok: boolean }[] = [
    { label: "Frequency", value: "5 / wk planned · 4 logged", ok: false },
    { label: "Duration", value: "30 min planned · 28 min avg logged", ok: true },
    { label: "Location", value: "Reading lab · 1 session in gen-ed", ok: false },
  ];
  return (
    <section
      className="mt-4 rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="flex items-baseline justify-between px-4 py-2.5"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div
          className="inline-flex items-baseline gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Plan adherence — this week
        </div>
        <span
          className="text-[10px] uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Frequency · Duration · Location
        </span>
      </div>
      <ul className="grid grid-cols-1 md:grid-cols-3">
        {checks.map((c, i) => (
          <li
            key={c.label}
            className="flex items-baseline gap-3 px-4 py-3 text-xs"
            style={{
              borderTop: i === 0 ? "none" : undefined,
              borderLeft: i === 0 ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
            <span
              aria-hidden
              className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ background: c.ok ? "#1f6f44" : "#8a342a" }}
            />
            <span className="w-20 shrink-0" style={{ color: "var(--shell-muted)" }}>
              {c.label}
            </span>
            <span style={{ color: "var(--shell-ink)" }}>{c.value}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function sessionStatus(s: ServiceSession): {
  Icon: typeof CheckCircle2;
  label: string;
  fg: string;
  bg: string;
} {
  if (s.status === "logged")
    return { Icon: CheckCircle2, label: "Logged", fg: "#1f6f44", bg: "transparent" };
  if (s.status === "missed")
    return { Icon: PauseCircle, label: "Make-up owed", fg: "#8a342a", bg: "#fdf8f6" };
  if (s.status === "make-up")
    return { Icon: Timer, label: "Make-up", fg: "var(--shell-accent)", bg: "#fafaff" };
  return { Icon: Clock, label: "Planned", fg: "var(--shell-muted)", bg: "transparent" };
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function SidePanel({ next }: { next?: ServiceSession }) {
  return (
    <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
      <QuickEntry next={next} />
      <FidelityCard />
    </aside>
  );
}

function QuickEntry({ next }: { next?: ServiceSession }) {
  return (
    <section
      className="rounded-lg border bg-white"
      style={{ borderColor: "rgba(94,106,210,0.32)", background: "#fafaff" }}
    >
      <header className="px-4 py-3">
        <div
          className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-accent)" }}
        >
          <Sparkles size={11} strokeWidth={1.75} />
          Quick entry
        </div>
        <h3
          className="mt-1 text-[15px] font-semibold tracking-tight"
          style={{ color: "var(--shell-ink)" }}
        >
          Log the next one
        </h3>
        <p className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
          Pre-filled from your schedule.
        </p>
      </header>
      <div className="space-y-3 px-4 pb-4">
        <Picker label="Student" value={next?.studentShortName ?? "Inés D."} />
        <Picker label="Service" value={next?.service ?? "Resource room · math"} />
        <div className="grid grid-cols-2 gap-2">
          <Picker label="Setting" value={next?.setting ?? "Resource room"} />
          <NumberField label="Minutes" value={next?.minutesPlanned ?? 45} />
        </div>
        <label>
          <span
            className="text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Notes (optional)
          </span>
          <textarea
            rows={2}
            placeholder="What did the session focus on?"
            className="mt-1 block w-full resize-none rounded-md border bg-white px-3 py-2 text-sm outline-none"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          />
        </label>
        <button
          className="mt-1 w-full inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          <CheckCircle2 size={13} strokeWidth={1.75} />
          Log session
        </button>
      </div>
    </section>
  );
}

function Picker({ label, value }: { label: string; value: string }) {
  return (
    <button className="block w-full text-left">
      <span
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </span>
      <span
        className="mt-1 flex items-center justify-between rounded-md border bg-white px-3 py-2 text-sm"
        style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
      >
        <span className="truncate">{value}</span>
        <ChevronDown size={12} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
      </span>
    </button>
  );
}

function NumberField({ label, value }: { label: string; value: number }) {
  return (
    <label className="block">
      <span
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </span>
      <input
        type="number"
        defaultValue={value}
        className="mt-1 block w-full rounded-md border bg-white px-3 py-2 font-mono text-sm outline-none"
        style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
      />
    </label>
  );
}

function FidelityCard() {
  const pct = Math.round(
    (serviceSummary.weekDelivered / serviceSummary.weekPlanned) * 100,
  );
  return (
    <section
      className="rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="px-4 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <h3
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Weekly fidelity
        </h3>
      </header>
      <div className="px-4 py-4">
        <div className="flex items-baseline justify-between text-xs">
          <span style={{ color: "var(--shell-muted)" }}>Delivered vs. planned</span>
          <span
            className="font-mono tabular-nums"
            style={{ color: "var(--shell-ink)" }}
          >
            {pct}%
          </span>
        </div>
        <div
          className="mt-1.5 h-2 w-full overflow-hidden rounded-full"
          style={{ background: "#f4f4f7" }}
        >
          <div
            className="h-full"
            style={{ width: `${pct}%`, background: "#3a8e60" }}
          />
        </div>
        <p
          className="mt-3 text-xs leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          {serviceSummary.weekOwed} minutes owed across the caseload. One
          short-period and one snow-day cycle to recover.
        </p>
      </div>
    </section>
  );
}

function WeekGrid() {
  const students = ["Alex R.", "Maria S.", "Inés D.", "Jordan P.", "Noah C."];
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  const data: Record<string, Record<string, number | "missed" | "make-up" | null>> = {
    "Alex R.": { Mon: 60, Tue: 28, Wed: 60, Thu: 60, Fri: "make-up" },
    "Maria S.": { Mon: 30, Tue: 30, Wed: null, Thu: 30, Fri: null },
    "Inés D.": { Mon: 45, Tue: 45, Wed: 45, Thu: null, Fri: 45 },
    "Jordan P.": { Mon: 30, Tue: 30, Wed: 30, Thu: null, Fri: 30 },
    "Noah C.": { Mon: 90, Tue: 60, Wed: 90, Thu: null, Fri: 90 },
  };
  return (
    <section
      className="mt-8 overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center justify-between px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <h3 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          This week — at a glance
        </h3>
        <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
          May 12 – May 16
        </span>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full border-separate" style={{ borderSpacing: 0 }}>
          <thead>
            <tr>
              <th
                className="sticky left-0 z-10 bg-white px-4 py-2 text-left text-[11px] font-medium uppercase tracking-wider"
                style={{
                  color: "var(--shell-muted)",
                  borderRight: "1px solid var(--shell-hairline)",
                  borderBottom: "1px solid var(--shell-hairline)",
                  minWidth: 160,
                }}
              >
                Student
              </th>
              {days.map((d) => (
                <th
                  key={d}
                  className="px-2 py-2 text-center text-[11px] font-medium uppercase tracking-wider"
                  style={{
                    color: "var(--shell-muted)",
                    borderBottom: "1px solid var(--shell-hairline)",
                    minWidth: 84,
                  }}
                >
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr key={s}>
                <td
                  className="sticky left-0 z-10 bg-white px-4 py-2 text-sm"
                  style={{
                    color: "var(--shell-ink)",
                    borderRight: "1px solid var(--shell-hairline)",
                    borderBottom: "1px solid var(--shell-hairline)",
                  }}
                >
                  {s}
                </td>
                {days.map((d) => (
                  <td
                    key={d}
                    className="px-1.5 py-1"
                    style={{ borderBottom: "1px solid var(--shell-hairline)" }}
                  >
                    <Cellbox value={data[s]?.[d] ?? null} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Cellbox({ value }: { value: number | "missed" | "make-up" | null }) {
  if (value === null) {
    return (
      <div
        className="flex h-10 items-center justify-center rounded-md"
        style={{ background: "#fafafc", color: "var(--shell-muted)" }}
      >
        <span className="text-xs">—</span>
      </div>
    );
  }
  if (value === "missed") {
    return (
      <div
        className="flex h-10 items-center justify-center rounded-md"
        style={{ background: "#fdf8f6", color: "#8a342a", border: "1px solid #f1d8d2" }}
      >
        <span className="text-xs font-medium">Owed</span>
      </div>
    );
  }
  if (value === "make-up") {
    return (
      <div
        className="flex h-10 items-center justify-center rounded-md"
        style={{ background: "#fafaff", color: "var(--shell-accent)", border: "1px solid rgba(94,106,210,0.32)" }}
      >
        <span className="text-xs font-medium">Make-up</span>
      </div>
    );
  }
  return (
    <div
      className="flex h-10 items-center justify-center rounded-md"
      style={{
        background: "#eef6f1",
        color: "#1f6f44",
        border: "1px solid #dfeee6",
      }}
    >
      <span className="font-mono text-sm tabular-nums">{value}</span>
    </div>
  );
}

function MakeUpFooter() {
  return (
    <section
      className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white px-5 py-4"
      style={{ borderColor: "rgba(196,86,74,0.18)" }}
    >
      <div className="flex items-start gap-3">
        <AlarmClock
          size={15}
          strokeWidth={1.75}
          className="mt-0.5"
          style={{ color: "#8a342a" }}
        />
        <div>
          <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
            84 minutes of make-up owed this week
          </div>
          <p className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
            Most from Tuesday's snow-day short period. Friday's open block
            covers most of it.
          </p>
        </div>
      </div>
      <button
        className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
        style={{ background: "var(--shell-accent)" }}
      >
        Schedule make-ups
        <ArrowRight size={12} strokeWidth={2} />
      </button>
    </section>
  );
}

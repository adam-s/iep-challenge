// Time-cursor scrubber — a year-long timeline with a draggable cursor.
// As the cursor moves, the preview pane below shows what the plan
// looked like on that date. Event ticks along the line mark milestone
// changes (plan signed, amendment, eval complete). The forensic-replay
// motif made interactive.

import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileCheck,
  FilePenLine,
  GitBranch,
  History,
  ScrollText,
} from "lucide-react";

type Phase = {
  startDay: number; // 0 = leftmost
  endDay: number;
  label: string;
  serviceMinutes: number;
  aim: string;
  setting: string;
  note: string;
};

type Tick = {
  day: number;
  label: string;
  kind: "plan-signed" | "amendment" | "eval";
};

const TOTAL_DAYS = 280;
const CURSOR_DAY = 240; // ~late April — between amendment 1 and 2

const phases: Phase[] = [
  {
    startDay: 0,
    endDay: 86,
    label: "Annual plan, as signed",
    serviceMinutes: 200,
    aim: "60 wpm",
    setting: "Resource room · 4 days/wk",
    note: "Plan effective from the September signing.",
  },
  {
    startDay: 86,
    endDay: 196,
    label: "Mid-year amendment — added co-teach reading",
    serviceMinutes: 240,
    aim: "65 wpm",
    setting: "Resource room + co-teach reading block",
    note: "Co-teach reading added in late November; aim nudged from 60 → 65.",
  },
  {
    startDay: 196,
    endDay: 280,
    label: "Trimester-3 amendment — aim raised",
    serviceMinutes: 240,
    aim: "70 wpm",
    setting: "Resource room + co-teach reading block",
    note: "Trend supported raising aim to 70; service hours held steady.",
  },
];

const ticks: Tick[] = [
  { day: 0, label: "Sep 4 · Plan signed", kind: "plan-signed" },
  { day: 86, label: "Nov 29 · Amendment v2.0", kind: "amendment" },
  { day: 168, label: "Feb 19 · Mid-year probe baseline", kind: "eval" },
  { day: 196, label: "Mar 19 · Amendment v2.1", kind: "amendment" },
  { day: 252, label: "May 13 · Amendment v2.2 (open)", kind: "amendment" },
];

export default function TimeCursorPage() {
  const phase =
    phases.find((p) => CURSOR_DAY >= p.startDay && CURSOR_DAY < p.endDay) ??
    phases[phases.length - 1]!;
  const dateLabel = dayToDate(CURSOR_DAY);
  return (
    <div className="min-h-[calc(100vh-3.5rem)]">
      <div className="border-b" style={{ borderColor: "var(--shell-hairline)" }}>
        <div className="mx-auto max-w-6xl px-4 py-4 md:px-8">
          <Link
            href="/compositions"
            className="inline-flex items-center gap-1 text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            <ArrowLeft size={11} strokeWidth={1.75} />
            Compositions
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-8 md:px-8 md:py-10">
        <header>
          <div
            className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-accent)" }}
          >
            <History size={11} strokeWidth={1.75} />
            Time cursor
          </div>
          <h1
            className="mt-1 font-semibold tracking-tight"
            style={{ fontSize: 26, color: "var(--shell-ink)", letterSpacing: -0.3 }}
          >
            Drag back through the year.
          </h1>
          <p
            className="mt-2 max-w-2xl text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            The plan changes shape over time. Move the cursor to see what was
            in effect on any past day — useful for parent questions, due-
            process requests, or a fresh look at "what did we actually do?"
          </p>
        </header>

        <ScrubberCard cursorDay={CURSOR_DAY} dateLabel={dateLabel} />
        <PreviewCard phase={phase} dateLabel={dateLabel} />
        <NavRow />
      </div>
    </div>
  );
}

function ScrubberCard({
  cursorDay,
  dateLabel,
}: {
  cursorDay: number;
  dateLabel: string;
}) {
  const pct = (cursorDay / TOTAL_DAYS) * 100;
  return (
    <section
      className="mt-6 overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex flex-wrap items-baseline justify-between gap-3 px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div className="flex items-baseline gap-3">
          <h2 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
            September 2025 → today
          </h2>
          <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
            {TOTAL_DAYS} days
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <button
            className="rounded-md border bg-white px-2 py-1"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
          >
            <ChevronLeft size={11} strokeWidth={1.75} />
          </button>
          <span
            className="font-mono"
            style={{ color: "var(--shell-ink)" }}
          >
            {dateLabel}
          </span>
          <button
            className="rounded-md border bg-white px-2 py-1"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
          >
            <ChevronRight size={11} strokeWidth={1.75} />
          </button>
        </div>
      </header>
      <div className="px-5 py-6">
        <Scrubber pct={pct} />
        <PhaseRibbon />
        <MonthLabels />
      </div>
    </section>
  );
}

function Scrubber({ pct }: { pct: number }) {
  return (
    <div className="relative h-12">
      {/* Track */}
      <div
        className="absolute left-0 right-0 top-1/2 h-2 -translate-y-1/2 rounded-full"
        style={{ background: "#f4f4f7" }}
      />
      {/* Filled portion */}
      <div
        className="absolute left-0 top-1/2 h-2 -translate-y-1/2 rounded-full"
        style={{ width: `${pct}%`, background: "var(--shell-accent)" }}
      />
      {/* Ticks */}
      {ticks.map((t) => (
        <TickMark key={t.day} tick={t} />
      ))}
      {/* Cursor handle */}
      <div
        className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ left: `${pct}%` }}
      >
        <div
          className="h-7 w-7 rounded-full shadow-[0_2px_8px_-1px_rgba(15,15,20,0.25)]"
          style={{
            background: "#ffffff",
            border: "2px solid var(--shell-accent)",
          }}
        />
        <div
          className="absolute left-1/2 top-9 -translate-x-1/2 whitespace-nowrap rounded-md border px-2 py-1 text-[11px] font-medium"
          style={{
            borderColor: "var(--shell-hairline)",
            background: "#ffffff",
            color: "var(--shell-ink)",
            fontFamily: "var(--font-geist-mono)",
          }}
        >
          {dayToDate(CURSOR_DAY)}
        </div>
      </div>
    </div>
  );
}

function TickMark({ tick }: { tick: Tick }) {
  const pct = (tick.day / TOTAL_DAYS) * 100;
  const color =
    tick.kind === "plan-signed"
      ? "#1f6f44"
      : tick.kind === "amendment"
        ? "#c4884a"
        : "#4a3a72";
  return (
    <div
      className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${pct}%` }}
      title={tick.label}
    >
      <div
        className="h-4 w-1 rounded-sm"
        style={{ background: color }}
      />
    </div>
  );
}

function PhaseRibbon() {
  return (
    <div className="relative mt-8 h-7">
      {phases.map((p, i) => {
        const left = (p.startDay / TOTAL_DAYS) * 100;
        const width = ((p.endDay - p.startDay) / TOTAL_DAYS) * 100;
        const tint = phaseTint(i);
        return (
          <div
            key={p.startDay}
            className="absolute top-0 flex h-7 items-center justify-center overflow-hidden rounded-md px-3 text-[11px]"
            style={{
              left: `${left}%`,
              width: `${width}%`,
              background: tint.bg,
              color: tint.fg,
              border: `1px solid ${tint.border}`,
            }}
            title={p.label}
          >
            <span className="truncate font-medium">
              v{i + 2}.{i}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function phaseTint(i: number) {
  if (i === 0)
    return { bg: "#eef0fb", fg: "var(--shell-accent)", border: "rgba(94,106,210,0.32)" };
  if (i === 1)
    return { bg: "#f0eff8", fg: "#4a3a72", border: "rgba(74,58,114,0.32)" };
  return { bg: "rgba(58,142,96,0.10)", fg: "#1f6f44", border: "rgba(58,142,96,0.32)" };
}

function MonthLabels() {
  const months = [
    { day: 0, label: "Sep" },
    { day: 32, label: "Oct" },
    { day: 62, label: "Nov" },
    { day: 93, label: "Dec" },
    { day: 124, label: "Jan" },
    { day: 155, label: "Feb" },
    { day: 183, label: "Mar" },
    { day: 213, label: "Apr" },
    { day: 244, label: "May" },
  ];
  return (
    <div className="relative mt-4 h-4">
      {months.map((m) => (
        <span
          key={m.label}
          className="absolute -translate-x-1/2 font-mono text-[10px]"
          style={{
            left: `${(m.day / TOTAL_DAYS) * 100}%`,
            color: "var(--shell-muted)",
          }}
        >
          {m.label}
        </span>
      ))}
    </div>
  );
}

function dayToDate(day: number) {
  const start = new Date("2025-09-04T00:00:00");
  start.setDate(start.getDate() + day);
  return start.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function PreviewCard({ phase, dateLabel }: { phase: Phase; dateLabel: string }) {
  return (
    <section
      className="mt-6 overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex flex-wrap items-baseline justify-between gap-3 px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)", background: "#fafafc" }}
      >
        <div>
          <div
            className="text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Plan as of
          </div>
          <h2
            className="mt-0.5 text-[17px] font-semibold tracking-tight"
            style={{ color: "var(--shell-ink)" }}
          >
            {dateLabel}
          </h2>
        </div>
        <div
          className="inline-flex items-center gap-2 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          <ScrollText size={12} strokeWidth={1.75} />
          Read-only snapshot
        </div>
      </header>
      <div className="grid grid-cols-1 gap-0 md:grid-cols-3">
        <PreviewCell
          label="In effect"
          value={phase.label}
          icon={<FilePenLine size={12} strokeWidth={1.75} />}
        />
        <PreviewCell
          label="Service hours"
          value={`${phase.serviceMinutes} min/wk`}
          icon={<Clock size={12} strokeWidth={1.75} />}
          divided
        />
        <PreviewCell
          label="Reading aim"
          value={phase.aim}
          icon={<GitBranch size={12} strokeWidth={1.75} />}
          divided
          accent
        />
      </div>
      <div
        className="border-t px-5 py-4 text-sm leading-relaxed"
        style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
      >
        <div
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Setting
        </div>
        <div className="mt-1">{phase.setting}</div>
        <div
          className="mt-3 text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Why
        </div>
        <p className="mt-1 max-w-prose text-sm">{phase.note}</p>
      </div>
    </section>
  );
}

function PreviewCell({
  label,
  value,
  icon,
  divided,
  accent,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  divided?: boolean;
  accent?: boolean;
}) {
  return (
    <div
      className="px-5 py-4"
      style={{
        borderLeft: divided ? "1px solid var(--shell-hairline)" : "none",
      }}
    >
      <div
        className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {icon}
        {label}
      </div>
      <div
        className="mt-1 text-[15px] font-medium leading-snug"
        style={{ color: accent ? "var(--shell-accent)" : "var(--shell-ink)" }}
      >
        {value}
      </div>
    </div>
  );
}

function NavRow() {
  return (
    <div
      className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-white px-4 py-3 text-xs"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
    >
      <span className="inline-flex items-center gap-2">
        <FileCheck size={12} strokeWidth={1.75} style={{ color: "#1f6f44" }} />
        Plan signed
      </span>
      <span className="inline-flex items-center gap-2">
        <Calendar size={12} strokeWidth={1.75} style={{ color: "#c4884a" }} />
        Amendment
      </span>
      <span className="inline-flex items-center gap-2">
        <GitBranch size={12} strokeWidth={1.75} style={{ color: "#4a3a72" }} />
        Evaluation point
      </span>
      <Link
        href="/file"
        className="ml-auto inline-flex items-center gap-1 font-medium"
        style={{ color: "var(--shell-accent)" }}
      >
        Open the cumulative file
        <ChevronRight size={11} strokeWidth={1.75} />
      </Link>
    </div>
  );
}

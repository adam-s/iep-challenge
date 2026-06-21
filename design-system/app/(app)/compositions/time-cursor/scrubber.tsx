"use client";

import * as React from "react";
import { Clock, FilePenLine, ScrollText, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/datetime";
import { Timestamp } from "@/components/ui/timestamp";
import { Heading } from "@/components/ui/heading";
import { SectionLabel } from "@/components/ui/section";

type Phase = {
  start: number;
  end: number;
  version: string;
  inEffect: string;
  minutes: number;
  aim: string;
  setting: string;
  why: string;
};

type Tick = {
  day: number;
  label: string;
  kind: "signed" | "amendment" | "eval";
};

const TOTAL_DAYS = 280;
const START = new Date("2025-09-04T00:00:00");

const phases: Phase[] = [
  {
    start: 0,
    end: 86,
    version: "v2.0",
    inEffect: "Annual plan, as signed",
    minutes: 200,
    aim: "60 wpm",
    setting: "Resource room · 4 days/week",
    why: "Plan effective from the September signing.",
  },
  {
    start: 86,
    end: 196,
    version: "v2.1",
    inEffect: "Mid-year amendment — added co-teach reading",
    minutes: 240,
    aim: "65 wpm",
    setting: "Resource room + co-teach reading block",
    why: "Co-teach reading added in late November; aim nudged from 60 to 65.",
  },
  {
    start: 196,
    end: TOTAL_DAYS,
    version: "v2.2",
    inEffect: "Trimester-3 amendment — aim raised",
    minutes: 240,
    aim: "70 wpm",
    setting: "Resource room + co-teach reading block",
    why: "Trend supported raising the aim to 70; service hours held steady.",
  },
];

const ticks: Tick[] = [
  { day: 0, label: "Plan signed", kind: "signed" },
  { day: 86, label: "Amendment v2.1", kind: "amendment" },
  { day: 168, label: "Mid-year probe baseline", kind: "eval" },
  { day: 196, label: "Amendment v2.2", kind: "amendment" },
];

const months = [
  { day: 0, label: "Sep" },
  { day: 31, label: "Oct" },
  { day: 61, label: "Nov" },
  { day: 92, label: "Dec" },
  { day: 123, label: "Jan" },
  { day: 151, label: "Feb" },
  { day: 182, label: "Mar" },
  { day: 212, label: "Apr" },
  { day: 243, label: "May" },
];

const TICK_TONE: Record<Tick["kind"], string> = {
  signed: "bg-status-ok",
  amendment: "bg-status-warning",
  eval: "bg-primary",
};

function dayToDate(day: number) {
  const d = new Date(START);
  d.setDate(d.getDate() + day);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return formatDate(iso, { year: "always" });
}

export function Scrubber() {
  const [day, setDay] = React.useState(240);
  const pct = (day / TOTAL_DAYS) * 100;
  const phase =
    phases.find((p) => day >= p.start && day < p.end) ?? phases[phases.length - 1];
  const dateLabel = dayToDate(day);

  return (
    <div className="space-y-6">
      {/* Scrubber card */}
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <header className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border px-4 py-3">
          <div className="flex items-baseline gap-3">
            <Heading variant="card" as="h2">
              September 2025 → today
            </Heading>
            <span className="text-label text-muted-foreground">
              {TOTAL_DAYS} days
            </span>
          </div>
          <span className="rounded-md border border-border bg-muted px-2 py-1 text-label text-foreground">
            <Timestamp variant="inline">{dateLabel}</Timestamp>
          </span>
        </header>

        <div className="px-4 py-6">
          {/* Track + ticks + range input */}
          <div className="relative h-6">
            <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-muted" />
            <div
              className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-primary"
              style={{ width: `${pct}%` }}
            />
            {ticks.map((t) => (
              <span
                key={t.day}
                title={`${dayToDate(t.day)} · ${t.label}`}
                className={cn(
                  "absolute top-1/2 h-3.5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-sm",
                  TICK_TONE[t.kind],
                )}
                style={{ left: `${(t.day / TOTAL_DAYS) * 100}%` }}
              />
            ))}
            <input
              type="range"
              min={0}
              max={TOTAL_DAYS}
              value={day}
              onChange={(e) => setDay(Number(e.target.value))}
              aria-label="Day in plan history"
              className="absolute inset-x-0 top-1/2 h-6 w-full -translate-y-1/2 cursor-pointer appearance-none bg-transparent outline-none [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:bg-card [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:bg-card [&::-webkit-slider-thumb]:shadow-sm focus-visible:[&::-webkit-slider-thumb]:ring-3 focus-visible:[&::-webkit-slider-thumb]:ring-ring/50"
            />
          </div>

          {/* Phase ribbon */}
          <div className="relative mt-4 h-7">
            {phases.map((p) => {
              const left = (p.start / TOTAL_DAYS) * 100;
              const width = ((p.end - p.start) / TOTAL_DAYS) * 100;
              const here = p.version === phase.version;
              return (
                <div
                  key={p.version}
                  title={p.inEffect}
                  className={cn(
                    "absolute top-0 flex h-7 items-center justify-center overflow-hidden rounded-md border px-2 text-micro font-medium",
                    here
                      ? "border-surface-accent-border bg-surface-accent text-primary"
                      : "border-border bg-muted text-muted-foreground",
                  )}
                  style={{ left: `${left}%`, width: `calc(${width}% - 4px)` }}
                >
                  <span className="truncate">{p.version}</span>
                </div>
              );
            })}
          </div>

          {/* Month labels */}
          <div className="relative mt-3 h-4">
            {months.map((m) => (
              <span
                key={m.label}
                className="absolute -translate-x-1/2 font-mono text-micro text-muted-foreground"
                style={{ left: `${(m.day / TOTAL_DAYS) * 100}%` }}
              >
                {m.label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Snapshot preview */}
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <header className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border bg-surface-sunk px-4 py-3">
          <div>
            <SectionLabel>
              Plan as of
            </SectionLabel>
            <Heading variant="section" className="mt-0.5">
              {dateLabel}
            </Heading>
          </div>
          <span className="inline-flex items-center gap-2 text-label text-muted-foreground">
            <ScrollText className="size-3.5" strokeWidth={1.75} />
            Read-only snapshot
          </span>
        </header>

        <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
          <Cell icon={FilePenLine} label="In effect" value={phase.inEffect} />
          <Cell icon={Clock} label="Service hours" value={`${phase.minutes} min/wk`} />
          <Cell icon={Target} label="Reading aim" value={phase.aim} accent />
        </div>

        <div className="border-t border-border px-4 py-4">
          <SectionLabel>
            Setting
          </SectionLabel>
          <div className="mt-1 text-body text-foreground">{phase.setting}</div>
          <SectionLabel className="mt-3">
            Why
          </SectionLabel>
          <p className="mt-1 max-w-prose text-body leading-relaxed text-foreground">
            {phase.why}
          </p>
        </div>
      </section>
    </div>
  );
}

function Cell({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="px-4 py-4">
      <SectionLabel className="inline-flex items-center gap-1.5">
        <Icon className="size-3.5" strokeWidth={1.75} />
        {label}
      </SectionLabel>
      <div
        className={cn(
          "mt-1 text-body font-medium leading-snug",
          accent ? "text-primary" : "text-foreground",
        )}
      >
        {value}
      </div>
    </div>
  );
}

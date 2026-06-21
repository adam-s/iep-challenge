// Aim-line + phase-change chart — the canonical CBM artifact. A trend
// line, an aim line, the data points themselves, and vertical dashed
// markers where the intervention changed. This is the single most
// important chart in special-ed progress monitoring; promote to
// @iep/ui the moment it reaches a third call site.

import Link from "next/link";
import {
  ArrowLeft,
  ChevronDown,
  Download,
  Info,
  ListTree,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import {
  aimLinePhases,
  probes,
  type PhaseChange,
} from "@/lib/sample-data";

export default function AimLinePage() {
  const probe = probes[0]!; // Alex R. CBM-R fluency
  // Pad the trend to 14 weeks so phase markers line up cleanly.
  const trend = [...probe.trend];
  while (trend.length < 14) trend.unshift(trend[0]!);

  return (
    <div>
      <PageHeader
        eyebrow="Caseload · Aim line"
        title="The chart the team reads in two seconds."
        description="One probe, one aim line, the phase changes that explain the slope. The most-recited chart in special education — and the one we'll most want to embed elsewhere."
      />
      <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-6">
        <nav
          className="mb-4 flex items-center gap-1.5 text-sm"
          style={{ color: "var(--shell-muted)" }}
        >
          <Link href="/monitoring" className="inline-flex items-center gap-1 hover:underline">
            <ArrowLeft size={11} strokeWidth={1.75} />
            Monitoring
          </Link>
          <span>·</span>
          <span style={{ color: "var(--shell-ink)" }}>Aim line</span>
        </nav>

        <ChartControls probeName={probe.name} />

        <section
          className="mt-4 rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <header
            className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between md:gap-4 md:px-6"
            style={{ borderBottom: "1px solid var(--shell-hairline)" }}
          >
            <div className="min-w-0">
              <div
                className="truncate text-[10px] font-medium uppercase tracking-[0.14em]"
                style={{ color: "var(--shell-muted)" }}
              >
                Alex R. · {probe.name}
              </div>
              <div className="mt-0.5 text-sm" style={{ color: "var(--shell-ink)" }}>
                Trimester 3 · 14 weeks
              </div>
            </div>
            <Legend />
          </header>
          <div className="overflow-x-auto px-3 py-4 md:px-4 md:py-5">
            <AimLineChart trend={trend} phases={aimLinePhases} />
          </div>
          <footer
            className="grid grid-cols-1 gap-0 border-t md:grid-cols-3"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <Stat label="Trend slope" value="+1.2" unit="wpm/wk" tone="good" />
            <Stat
              label="Crossed aim line"
              value="Week 9"
              unit="3 wks above"
              tone="good"
              divided
            />
            <Stat
              label="Decision"
              value="Hold"
              unit="next review · W14"
              divided
            />
          </footer>
        </section>

        <section
          className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2"
          style={{}}
        >
          <PhaseList phases={aimLinePhases} />
          <ReadingGuide />
        </section>
      </div>
    </div>
  );
}

function ChartControls({ probeName }: { probeName: string }) {
  return (
    <div
      className="flex flex-wrap items-center gap-2 rounded-lg border bg-white px-3 py-2.5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <Pill icon={<ListTree size={12} strokeWidth={1.75} />} label="Student" value="Alex R." />
      <Pill label="Probe" value={probeName} />
      <Pill label="Window" value="Trimester 3 · 14 wks" />
      <Pill label="Compare" value="—" muted />
      <div className="ml-auto flex items-center gap-2">
        <button
          className="inline-flex items-center gap-1.5 rounded-md border bg-white px-2.5 py-1.5 text-xs"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          <Download size={11} strokeWidth={1.75} />
          Export
        </button>
        <button
          className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          Embed in plan
        </button>
      </div>
    </div>
  );
}

function Pill({
  icon,
  label,
  value,
  muted,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
  muted?: boolean;
}) {
  return (
    <button
      className="flex items-center gap-2 rounded-md border bg-white px-2.5 py-1.5 text-xs"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-ink)",
      }}
    >
      {icon ? <span style={{ color: "var(--shell-muted)" }}>{icon}</span> : null}
      <span style={{ color: "var(--shell-muted)" }}>{label}</span>
      <span style={{ color: muted ? "var(--shell-muted)" : "var(--shell-ink)" }}>
        {value}
      </span>
      <ChevronDown size={11} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
    </button>
  );
}

function Legend() {
  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]"
      style={{ color: "var(--shell-muted)" }}
    >
      <span className="inline-flex items-center gap-1.5">
        <span
          className="inline-block h-0.5 w-4 rounded"
          style={{ background: "#0f0f14" }}
        />
        Trend
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          className="inline-block h-0.5 w-4 rounded"
          style={{
            background: "transparent",
            borderTop: "1.5px dashed #5e6ad2",
          }}
        />
        Aim
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          className="inline-block h-3 w-px"
          style={{ background: "#c4884a" }}
        />
        Phase change
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          className="inline-block h-2 w-3"
          style={{ background: "#f4f4f7", border: "1px solid #e7e7ec" }}
        />
        Baseline
      </span>
    </div>
  );
}

function AimLineChart({
  trend,
  phases,
}: {
  trend: number[];
  phases: PhaseChange[];
}) {
  const W = 940;
  const H = 340;
  const padL = 48;
  const padR = 24;
  const padT = 32;
  const padB = 56;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const yMin = 30;
  const yMax = 80;
  const yRange = yMax - yMin;
  const yTicks = [30, 40, 50, 60, 70, 80];
  // X axis: 14 weeks, 1-indexed positions
  const xCount = trend.length;
  const step = innerW / (xCount - 1);
  const xFor = (week: number) => padL + (week - 1) * step;
  const yFor = (v: number) =>
    padT + innerH - ((v - yMin) / yRange) * innerH;

  // Aim line: start at week 1 from 50 → end at week 14 at 70 (with a step up in W9)
  const aimStart = 50;
  const aimMid = 60;
  const aimEnd = 72;
  // Baseline band 40–48 over weeks 1–3
  const baselineFromWeek = 1;
  const baselineToWeek = 3;

  const points = trend
    .map((v, i) => `${xFor(i + 1)},${yFor(v)}`)
    .join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[640px]">
      <defs>
        <pattern
          id="hatch"
          patternUnits="userSpaceOnUse"
          width="6"
          height="6"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" y2="6" stroke="#e7e7ec" strokeWidth="1" />
        </pattern>
      </defs>
      {/* Baseline band */}
      <rect
        x={xFor(baselineFromWeek)}
        y={yFor(48)}
        width={xFor(baselineToWeek) - xFor(baselineFromWeek)}
        height={yFor(40) - yFor(48)}
        fill="url(#hatch)"
        opacity={0.8}
      />
      <text
        x={xFor(baselineFromWeek) + 4}
        y={yFor(48) - 4}
        style={{ fontSize: 10, fill: "#6b7280" }}
      >
        baseline 40–48 wpm
      </text>

      {/* Horizontal grid + y-axis */}
      {yTicks.map((t) => (
        <g key={t}>
          <line
            x1={padL}
            x2={W - padR}
            y1={yFor(t)}
            y2={yFor(t)}
            stroke="#eef0f4"
            strokeWidth={1}
          />
          <text
            x={padL - 8}
            y={yFor(t) + 3}
            textAnchor="end"
            style={{
              fontSize: 10,
              fill: "#6b7280",
              fontFamily: "var(--font-geist-mono)",
            }}
          >
            {t}
          </text>
        </g>
      ))}
      <text
        x={12}
        y={padT - 14}
        style={{
          fontSize: 10,
          fill: "#6b7280",
          fontFamily: "var(--font-geist-mono)",
        }}
      >
        WCPM
      </text>

      {/* Phase change vertical lines + labels */}
      {phases.map((p, i) => (
        <g key={p.week}>
          <line
            x1={xFor(p.week)}
            x2={xFor(p.week)}
            y1={padT - 4}
            y2={H - padB + 4}
            stroke="#c4884a"
            strokeWidth={1}
            strokeDasharray="3 3"
            opacity={0.7}
          />
          <text
            x={xFor(p.week) + 4}
            y={padT - 12 + (i % 2) * 14}
            style={{
              fontSize: 10,
              fill: "#8a6a2a",
              fontFamily: "var(--font-geist-mono)",
            }}
          >
            ◇ {p.label}
          </text>
        </g>
      ))}

      {/* Aim line — three segments: pre-baseline, intervention, after-raise */}
      <path
        d={`M ${xFor(1)} ${yFor(aimStart)} L ${xFor(4)} ${yFor(aimMid)} L ${xFor(9)} ${yFor(68)} L ${xFor(14)} ${yFor(aimEnd)}`}
        fill="none"
        stroke="#5e6ad2"
        strokeWidth={1.5}
        strokeDasharray="5 4"
      />
      <text
        x={xFor(14) - 4}
        y={yFor(aimEnd) - 8}
        textAnchor="end"
        style={{ fontSize: 10, fill: "#5e6ad2", fontWeight: 500 }}
      >
        aim → 72 wpm
      </text>

      {/* Trend polyline */}
      <polyline
        fill="none"
        stroke="#0f0f14"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      {trend.map((v, i) => {
        // Inside baseline band → hollow; crossed aim → indigo fill
        const week = i + 1;
        const inBaseline = week >= baselineFromWeek && week <= baselineToWeek;
        const aboveAim =
          week >= 9 ? v >= 68 + (week - 9) * 0.8 : v >= 50 + (week - 1) * 1.5;
        return (
          <circle
            key={i}
            cx={xFor(week)}
            cy={yFor(v)}
            r={3}
            fill={inBaseline ? "#fff" : aboveAim ? "#5e6ad2" : "#0f0f14"}
            stroke={inBaseline ? "#0f0f14" : "transparent"}
            strokeWidth={1.5}
          />
        );
      })}

      {/* X-axis week labels */}
      {Array.from({ length: xCount }).map((_, i) => (
        <text
          key={i}
          x={xFor(i + 1)}
          y={H - padB + 18}
          textAnchor="middle"
          style={{
            fontSize: 10,
            fill: "#6b7280",
            fontFamily: "var(--font-geist-mono)",
          }}
        >
          W{i + 1}
        </text>
      ))}
      <text
        x={padL}
        y={H - 14}
        style={{ fontSize: 10, fill: "#6b7280" }}
      >
        Feb 12 — May 14, 2026
      </text>
    </svg>
  );
}

function Stat({
  label,
  value,
  unit,
  tone,
  divided,
}: {
  label: string;
  value: string;
  unit?: string;
  tone?: "good" | "warn";
  divided?: boolean;
}) {
  const color =
    tone === "good" ? "#1f6f44" : tone === "warn" ? "#c4884a" : "var(--shell-ink)";
  return (
    <div
      className="px-6 py-4"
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
      <div className="mt-1 flex items-baseline gap-2">
        <span
          className="font-mono text-xl font-semibold tabular-nums"
          style={{ color }}
        >
          {value}
        </span>
        {unit ? (
          <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
            {unit}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function PhaseList({ phases }: { phases: PhaseChange[] }) {
  return (
    <section
      className="rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <h3 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          Phase changes
        </h3>
        <p className="text-xs" style={{ color: "var(--shell-muted)" }}>
          What the team changed, and when.
        </p>
      </header>
      <ol>
        {phases.map((p) => (
          <li
            key={p.week}
            className="flex items-baseline gap-3 px-5 py-2.5"
            style={{ borderTop: "1px solid var(--shell-hairline)" }}
          >
            <span
              className="font-mono text-xs shrink-0"
              style={{ color: "var(--shell-muted)", width: 36 }}
            >
              W{p.week}
            </span>
            <span
              className="mt-0.5 inline-block h-2 w-2 shrink-0 rotate-45"
              style={{ background: "#c4884a" }}
            />
            <span className="text-sm" style={{ color: "var(--shell-ink)" }}>
              {p.label}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ReadingGuide() {
  return (
    <section
      className="rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center justify-between px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <h3 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          How to read this chart
        </h3>
        <Info size={13} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
      </header>
      <ul className="px-5 py-3 text-sm leading-relaxed" style={{ color: "var(--shell-ink)" }}>
        <li className="py-1">
          <span style={{ color: "var(--shell-muted)" }}>·</span> Open circles
          are the <em>baseline</em>: where the student started before any
          intervention.
        </li>
        <li className="py-1">
          <span style={{ color: "var(--shell-muted)" }}>·</span> The dashed
          indigo line is the <em>aim</em> — where the trend needs to be by
          trimester end.
        </li>
        <li className="py-1">
          <span style={{ color: "var(--shell-muted)" }}>·</span> Amber verticals
          mark <em>phase changes</em> — moments the intervention shifted.
        </li>
        <li className="py-1">
          <span style={{ color: "var(--shell-muted)" }}>·</span> Filled indigo
          dots are data points <em>above the aim</em>. Three in a row is the
          decision rule for "step down."
        </li>
      </ul>
    </section>
  );
}

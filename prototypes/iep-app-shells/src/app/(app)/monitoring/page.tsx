// Caseload monitor — the domain translation of a hospital ICU dashboard.
// Each "patient card" becomes a student with a goal-vital grid; the
// hemodynamics overlay becomes a goal-trajectory chart that can plot
// multiple measurable goals across a trimester. The composition is the
// reference: filters bar, building counts, search + view, grid, overlay.

import Link from "next/link";
import {
  ArrowRight,
  Bed,
  ChevronDown,
  Filter,
  GraduationCap,
  Plus,
  School,
  Search,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import {
  buildingStats,
  monitors,
  type StudentMonitor,
  type Vital,
  type GoalSeries,
} from "@/lib/sample-data";

export default function MonitoringPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Caseload · Monitoring"
        title="Lincoln Elementary, this week."
        description="A goal-vital read on every student on your caseload. Cards mark what's on-track, off-track, and quietly drifting. The overlay below picks one student's multi-goal trajectory."
      />
      <div className="mx-auto max-w-7xl px-4 py-5 md:px-8 md:py-6">
        <FilterBar />
        <BuildingHeader />
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {monitors.map((m) => (
            <StudentCard key={m.studentId} monitor={m} />
          ))}
        </div>
      </div>
      <TrajectoryOverlay monitor={monitors[0]!} />
      <ProbeSyncToast />
    </div>
  );
}

function FilterBar() {
  return (
    <div
      className="flex flex-wrap items-center gap-3 rounded-lg border bg-white px-4 py-3"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <DropdownPill
        icon={<School size={13} strokeWidth={1.75} />}
        label="Building"
        value="Lincoln Elementary"
      />
      <DropdownPill
        icon={<GraduationCap size={13} strokeWidth={1.75} />}
        label="Grade band"
        value="K–5"
      />
      <DropdownPill
        icon={<Bed size={13} strokeWidth={1.75} />}
        label="Plan type"
        value="All"
      />
      <div className="grid w-full grid-cols-2 gap-x-4 gap-y-2 text-xs sm:flex sm:w-auto sm:items-center sm:gap-5 md:ml-auto">
        <StatChip label="Caseload slots" value={String(buildingStats.totalSlots)} />
        <StatChip label="Active cases" value={String(buildingStats.activeCases)} />
        <StatChip label="Drafts" value={String(buildingStats.draftCases)} />
        <StatChip
          label="Off-track this week"
          value={String(buildingStats.abnormalThisWeek)}
          tone="warn"
        />
      </div>
    </div>
  );
}

function DropdownPill({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <button
      className="flex items-center gap-2 rounded-md border bg-white px-3 py-1.5 text-sm transition-colors hover:bg-[#f4f4f7]"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
    >
      <span style={{ color: "var(--shell-muted)" }}>{icon}</span>
      <span style={{ color: "var(--shell-muted)" }}>{label}</span>
      <span>{value}</span>
      <ChevronDown size={13} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
    </button>
  );
}

function StatChip({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "warn";
}) {
  const valueColor = tone === "warn" ? "#c4564a" : "var(--shell-ink)";
  return (
    <div className="flex items-baseline gap-2">
      <span style={{ color: "var(--shell-muted)" }}>{label}</span>
      <span className="font-mono font-medium" style={{ color: valueColor }}>
        {value}
      </span>
    </div>
  );
}

function BuildingHeader() {
  return (
    <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2
          className="font-semibold tracking-tight"
          style={{ fontSize: 22, color: "var(--shell-ink)" }}
        >
          {buildingStats.building}{" "}
          <span
            className="ml-2 rounded-md px-2 py-0.5 text-xs font-medium align-middle"
            style={{ background: "#eef0fb", color: "var(--shell-accent)" }}
          >
            {buildingStats.activeCases} active
          </span>
        </h2>
        <p className="mt-0.5 text-sm" style={{ color: "var(--shell-muted)" }}>
          Manage your caseload and read goal-level signal.
        </p>
      </div>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        <div
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md border bg-white px-3 py-1.5 text-sm sm:flex-none"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-muted)",
            minWidth: 0,
          }}
        >
          <Search size={13} strokeWidth={1.75} />
          <span className="truncate sm:w-[260px]">Search student, case #, goal…</span>
        </div>
        <button
          className="hidden items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm transition-colors hover:bg-[#f4f4f7] sm:flex"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          <Filter size={13} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
          View
        </button>
        <button
          className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium"
          style={{ background: "var(--shell-accent)", color: "#fff" }}
        >
          <Plus size={13} strokeWidth={2} />
          <span className="hidden sm:inline">Add referral</span>
          <span className="sm:hidden">Add</span>
        </button>
      </div>
    </div>
  );
}

function StudentCard({ monitor }: { monitor: StudentMonitor }) {
  const abnormal = monitor.vitals.find((v) => v.tone === "abnormal");
  return (
    <article
      className="rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-start justify-between gap-3 px-4 pt-3 pb-2"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div>
          <div className="flex items-baseline gap-2">
            <span
              className="font-mono text-[11px]"
              style={{ color: "var(--shell-muted)" }}
            >
              {monitor.caseNumber}
            </span>
            <Link
              href={`/monitoring/${monitor.studentId}`}
              className="text-sm font-medium hover:underline"
              style={{ color: "var(--shell-ink)" }}
            >
              {monitor.shortName}
            </Link>
            <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
              · {monitor.grade}
            </span>
          </div>
          <div className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
            Days on plan: {monitor.daysOnPlan} · Need-intensity:{" "}
            <span className="font-mono">{monitor.needIntensity}</span> ·{" "}
            {monitor.referralSource}
          </div>
        </div>
        <StatusBadge status={monitor.status} tier={monitor.serviceTier} />
      </header>
      <div className="grid grid-cols-3 divide-x divide-y" style={dividerStyle}>
        {monitor.vitals.map((v) => (
          <VitalCell key={v.label} vital={v} />
        ))}
      </div>
      {abnormal ? (
        <div
          className="flex items-start gap-2 px-4 py-2.5"
          style={{ background: "#fbf3f1", color: "#8a342a" }}
        >
          <div
            className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ background: "#c4564a" }}
          />
          <div className="text-xs leading-relaxed">
            <span className="font-medium">Abnormal {abnormal.label}.</span>{" "}
            <span style={{ color: "#a04f43" }}>
              Trending off the aim line — consider a tier-III review or
              re-baseline this week.
            </span>
          </div>
        </div>
      ) : null}
    </article>
  );
}

function VitalCell({ vital }: { vital: Vital }) {
  const color =
    vital.tone === "abnormal"
      ? "#c4564a"
      : vital.tone === "warn"
        ? "#c4884a"
        : vital.tone === "good"
          ? "#1f6f44"
          : "var(--shell-muted)";
  return (
    <div className="px-3 py-2">
      <div
        className="truncate text-[11px]"
        style={{ color: "var(--shell-muted)", letterSpacing: 0 }}
      >
        {vital.label}
      </div>
      <div className="mt-0.5 flex items-baseline gap-1">
        <span
          className="font-mono text-[15px] font-medium tabular-nums"
          style={{ color }}
        >
          {vital.value}
        </span>
        {vital.unit ? (
          <span
            className="text-[10px]"
            style={{ color: "var(--shell-muted)" }}
          >
            {vital.unit}
          </span>
        ) : null}
      </div>
    </div>
  );
}

const dividerStyle = {
  borderColor: "var(--shell-hairline)",
} as React.CSSProperties;

function StatusBadge({
  status,
  tier,
}: {
  status: StudentMonitor["status"];
  tier: StudentMonitor["serviceTier"];
}) {
  const bg =
    status === "Active"
      ? "rgba(58, 142, 96, 0.12)"
      : status === "Draft"
        ? "#fdf6ec"
        : "#fbf3f1";
  const fg =
    status === "Active" ? "#1f6f44" : status === "Draft" ? "#8a6a2a" : "#8a342a";
  return (
    <div className="flex flex-col items-end gap-1">
      <span
        className="rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider"
        style={{ background: bg, color: fg }}
      >
        {status}
      </span>
      <span
        className="rounded-md border px-1.5 py-0.5 text-[10px] font-mono"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-muted)",
        }}
      >
        Tier {tier}
      </span>
    </div>
  );
}

function TrajectoryOverlay({ monitor }: { monitor: StudentMonitor }) {
  return (
    <aside
      className="pointer-events-none fixed bottom-6 right-6 hidden xl:block"
      style={{ width: 720, maxWidth: "calc(100vw - 320px)" }}
      aria-hidden
    >
      <div
        className="pointer-events-auto rounded-lg border bg-white shadow-[0_18px_38px_-22px_rgba(15,15,20,0.22)]"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <header
          className="flex items-center justify-between gap-3 px-5 py-2.5"
          style={{ borderBottom: "1px solid var(--shell-hairline)" }}
        >
          <div className="flex items-baseline gap-2">
            <h3 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
              Goal trajectory · {monitor.shortName}
            </h3>
            <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
              {monitor.planType} · {monitor.setting}
            </span>
          </div>
          <div className="flex items-center gap-1 text-xs">
            <button
              className="rounded-md px-2.5 py-1 font-medium"
              style={{
                background: "var(--shell-accent)",
                color: "#fff",
              }}
            >
              Graph
            </button>
            <button
              className="rounded-md px-2.5 py-1"
              style={{ color: "var(--shell-muted)" }}
            >
              Table
            </button>
          </div>
        </header>
        <div className="flex">
          <SeriesPicker series={monitor.trajectory} />
          <TrajectoryChart series={monitor.trajectory} />
        </div>
      </div>
    </aside>
  );
}

function SeriesPicker({ series }: { series: GoalSeries[] }) {
  const candidates = [
    ...series.map((s) => ({ key: s.key, label: s.label, scale: s.scale, on: true })),
    { key: "p1", label: "Math accuracy", scale: "90", on: false },
    { key: "p2", label: "Articulation", scale: "—", on: false },
    { key: "p3", label: "Attendance", scale: "—", on: false },
    { key: "p4", label: "Service min", scale: "240", on: false },
  ];
  return (
    <div
      className="grid w-44 shrink-0 grid-cols-[16px_1fr_30px] items-center gap-y-1.5 px-3 py-3 text-[11px]"
      style={{ borderRight: "1px solid var(--shell-hairline)" }}
    >
      <div
        className="col-span-3 mb-1 font-medium uppercase tracking-[0.12em]"
        style={{ color: "var(--shell-muted)", fontSize: 10 }}
      >
        <span className="grid grid-cols-[16px_1fr_30px]">
          <span>View</span>
          <span></span>
          <span className="text-right">Scale</span>
        </span>
      </div>
      {candidates.map((c) => (
        <Row key={c.key} label={c.label} scale={c.scale} on={c.on} />
      ))}
    </div>
  );
}

function Row({
  label,
  scale,
  on,
}: {
  label: string;
  scale: string;
  on: boolean;
}) {
  return (
    <>
      <div className="flex items-center">
        <span
          className="flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border"
          style={{
            borderColor: on ? "var(--shell-accent)" : "var(--shell-hairline)",
            background: on ? "var(--shell-accent)" : "#fff",
          }}
        >
          {on ? (
            <svg viewBox="0 0 10 10" className="h-2 w-2">
              <path
                d="M1.5 5.2 L4 7.5 L8.5 2.5"
                fill="none"
                stroke="#fff"
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : null}
        </span>
      </div>
      <span
        className="truncate"
        style={{ color: on ? "var(--shell-ink)" : "var(--shell-muted)" }}
      >
        {label}
      </span>
      <span
        className="text-right font-mono"
        style={{ color: "var(--shell-muted)" }}
      >
        {scale}
      </span>
    </>
  );
}

function TrajectoryChart({ series }: { series: GoalSeries[] }) {
  const W = 480;
  const H = 168;
  const padL = 12;
  const padR = 12;
  const padT = 18;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const weeks = ["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8", "W9", "W10", "W11", "W12", "W13", "W14"];
  return (
    <div className="min-w-0 flex-1 px-2 py-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {/* horizontal grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <line
            key={t}
            x1={padL}
            x2={W - padR}
            y1={padT + innerH * t}
            y2={padT + innerH * t}
            stroke="#eef0f4"
            strokeWidth={1}
          />
        ))}
        {/* aim line */}
        <line
          x1={padL}
          x2={W - padR}
          y1={padT + innerH * 0.32}
          y2={padT + innerH * 0.05}
          stroke="#9aa3c4"
          strokeWidth={1}
          strokeDasharray="3 4"
        />
        <text
          x={W - padR - 4}
          y={padT + innerH * 0.05 - 4}
          textAnchor="end"
          style={{ fontSize: 9, fill: "#6b7280" }}
        >
          aim
        </text>
        {/* series */}
        {series.map((s) => {
          const min = Math.min(...s.data);
          const max = Math.max(...s.data);
          const range = max - min || 1;
          const step = innerW / (s.data.length - 1);
          const points = s.data
            .map(
              (v, i) =>
                `${padL + i * step},${padT + innerH - ((v - min) / range) * innerH}`,
            )
            .join(" ");
          return (
            <g key={s.key}>
              <polyline
                fill="none"
                stroke={s.color}
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
                opacity={0.9}
              />
              {s.data.map((v, i) => (
                <circle
                  key={i}
                  cx={padL + i * step}
                  cy={padT + innerH - ((v - min) / range) * innerH}
                  r={1.8}
                  fill={s.color}
                />
              ))}
            </g>
          );
        })}
        {/* x-axis labels */}
        {weeks.map((w, i) => (
          <text
            key={w}
            x={padL + (innerW / (weeks.length - 1)) * i}
            y={H - 8}
            textAnchor="middle"
            style={{ fontSize: 9, fill: "#6b7280", fontFamily: "var(--font-geist-mono)" }}
          >
            {w}
          </text>
        ))}
      </svg>
      <div className="flex items-center gap-3 px-2 pb-1">
        {series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5 text-[11px]">
            <span
              className="inline-block h-0.5 w-3 rounded"
              style={{ background: s.color }}
            />
            <span style={{ color: "var(--shell-muted)" }}>{s.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function ProbeSyncToast() {
  return (
    <div className="pointer-events-none fixed bottom-8 right-8 hidden lg:block">
      <div
        className="pointer-events-auto flex items-center gap-3 rounded-lg border bg-white px-4 py-3 shadow-[0_14px_30px_-18px_rgba(15,15,20,0.18)]"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <div className="relative flex h-9 w-9 items-center justify-center">
          <span
            className="absolute inset-0 rounded-full"
            style={{ background: "rgba(58, 142, 96, 0.08)" }}
          />
          <span
            className="absolute inset-1.5 rounded-full"
            style={{ background: "rgba(58, 142, 96, 0.14)" }}
          />
          <span
            className="relative flex h-5 w-5 items-center justify-center rounded-full"
            style={{ background: "#3a8e60", color: "#fff" }}
          >
            <svg viewBox="0 0 12 12" width="10" height="10">
              <path
                d="M2 6.4 L4.8 9 L10 3.2"
                fill="none"
                stroke="#fff"
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </div>
        <div>
          <div
            className="text-sm font-medium"
            style={{ color: "#1f6f44" }}
          >
            Probe synced
          </div>
          <div className="text-xs" style={{ color: "var(--shell-muted)" }}>
            Alex R. · CBM-R 62 WCPM logged to Goal #2.
          </div>
        </div>
        <Link
          href="/monitoring/alex-r"
          className="ml-3 inline-flex items-center gap-1 text-xs font-medium"
          style={{ color: "var(--shell-accent)" }}
        >
          Open <ArrowRight size={11} strokeWidth={2} />
        </Link>
      </div>
    </div>
  );
}

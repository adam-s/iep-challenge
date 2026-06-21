// District compliance heatmap — buildings down the left, obligations
// across the top. Each cell is a percentage rendered as a tinted swatch
// (green ≥ 95, amber 80-94, red < 80). The eye scans columns for
// program weak spots and rows for buildings that need a call. The
// composition pairs the heatmap with a stat strip + per-building drawer
// stub.

import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Download,
  Filter,
  GraduationCap,
  Search,
  TrendingUp,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import {
  buildings,
  districtSummary,
  obligations,
  type Building,
} from "@/lib/sample-data";

export default function ComplianceHeatmapPage() {
  return (
    <div>
      <PageHeader
        eyebrow="District · Compliance"
        title="The thirty-thousand-foot view."
        description="Every building, every regulatory obligation, on one screen. Columns tell you where the district is weakest; rows tell you which principal to call."
        actions={
          <div className="flex items-center gap-2">
            <button
              className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            >
              <Download size={13} strokeWidth={1.75} />
              Export
            </button>
            <button
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
              style={{ background: "var(--shell-accent)" }}
            >
              Schedule board update
              <ArrowRight size={12} strokeWidth={2} />
            </button>
          </div>
        }
      />
      <div className="mx-auto max-w-7xl px-4 py-5 md:px-8 md:py-6">
        <StatStrip />
        <FilterBar />
        <Heatmap />
        <Legend />
      </div>
    </div>
  );
}

function StatStrip() {
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="grid grid-cols-2 md:grid-cols-4">
        <StatCell
          label="District"
          value={districtSummary.district}
          mono
        />
        <StatCell
          label="Open cases"
          value={String(districtSummary.totalCases)}
          divided
        />
        <StatCell
          label="Overall compliance"
          value={`${districtSummary.overallCompliance}%`}
          divided
          tone="good"
        />
        <StatCell
          label="Quarter trend"
          value={districtSummary.trend}
          divided
          icon={<TrendingUp size={11} strokeWidth={1.75} />}
        />
      </div>
    </section>
  );
}

function StatCell({
  label,
  value,
  divided,
  tone,
  mono,
  icon,
}: {
  label: string;
  value: string;
  divided?: boolean;
  tone?: "good";
  mono?: boolean;
  icon?: React.ReactNode;
}) {
  const color = tone === "good" ? "#1f6f44" : "var(--shell-ink)";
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
      <div
        className={`mt-1 flex items-baseline gap-2 ${mono ? "font-mono text-base" : "font-mono text-xl font-semibold"}`}
        style={{ color }}
      >
        {icon ? <span style={{ color: "#1f6f44" }}>{icon}</span> : null}
        {value}
      </div>
    </div>
  );
}

function FilterBar() {
  return (
    <div
      className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border bg-white px-4 py-3"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <Pill icon={<Building2 size={13} strokeWidth={1.75} />} label="Scope" value="All buildings" />
      <Pill icon={<GraduationCap size={13} strokeWidth={1.75} />} label="Level" value="All" />
      <Pill label="Trimester" value="Trimester 3" />
      <Pill label="Threshold" value="Flag < 85%" />
      <div className="ml-auto flex items-center gap-2">
        <div
          className="flex items-center gap-2 rounded-md border bg-white px-3 py-1.5 text-sm"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-muted)",
            minWidth: 220,
          }}
        >
          <Search size={13} strokeWidth={1.75} />
          <span>Search building, obligation…</span>
        </div>
        <button
          className="flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          <Filter size={13} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
          View
        </button>
      </div>
    </div>
  );
}

function Pill({
  icon,
  label,
  value,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <button
      className="flex items-center gap-2 rounded-md border bg-white px-3 py-1.5 text-sm"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
    >
      {icon ? <span style={{ color: "var(--shell-muted)" }}>{icon}</span> : null}
      <span style={{ color: "var(--shell-muted)" }}>{label}</span>
      <span>{value}</span>
    </button>
  );
}

function Heatmap() {
  return (
    <section
      className="mt-4 overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-separate" style={{ borderSpacing: 0 }}>
          <thead>
            <tr>
              <th
                className="sticky left-0 z-10 bg-white px-4 py-2 text-left text-[11px] font-medium uppercase tracking-wider"
                style={{
                  color: "var(--shell-muted)",
                  borderBottom: "1px solid var(--shell-hairline)",
                  borderRight: "1px solid var(--shell-hairline)",
                  minWidth: 220,
                }}
              >
                Building
              </th>
              {obligations.map((o) => (
                <th
                  key={o.key}
                  className="px-2 py-2 text-center text-[11px] font-medium uppercase tracking-wider"
                  style={{
                    color: "var(--shell-muted)",
                    borderBottom: "1px solid var(--shell-hairline)",
                    minWidth: 84,
                  }}
                  title={o.label}
                >
                  {o.shortLabel}
                </th>
              ))}
              <th
                className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider"
                style={{
                  color: "var(--shell-muted)",
                  borderBottom: "1px solid var(--shell-hairline)",
                }}
              >
                Bldg avg
              </th>
            </tr>
          </thead>
          <tbody>
            {buildings.map((b) => (
              <BuildingRow key={b.id} building={b} />
            ))}
            <DistrictAvgRow />
          </tbody>
        </table>
      </div>
    </section>
  );
}

function BuildingRow({ building }: { building: Building }) {
  const scores = obligations.map((o) => building.scores[o.key]);
  const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  return (
    <tr>
      <td
        className="sticky left-0 z-10 bg-white px-4 py-2"
        style={{
          borderBottom: "1px solid var(--shell-hairline)",
          borderRight: "1px solid var(--shell-hairline)",
        }}
      >
        <Link
          href="#"
          className="block hover:underline"
          style={{ color: "var(--shell-ink)" }}
        >
          <div className="text-sm font-medium">{building.name}</div>
          <div className="text-[10px]" style={{ color: "var(--shell-muted)" }}>
            {building.level} · {building.activeCases} active
          </div>
        </Link>
      </td>
      {obligations.map((o) => (
        <td
          key={o.key}
          className="px-1.5 py-1"
          style={{ borderBottom: "1px solid var(--shell-hairline)" }}
        >
          <HeatCell value={building.scores[o.key]} />
        </td>
      ))}
      <td
        className="px-3 py-2 text-right"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <span
          className="font-mono text-sm tabular-nums"
          style={{ color: tintFor(avg).fg }}
        >
          {avg}
        </span>
      </td>
    </tr>
  );
}

function DistrictAvgRow() {
  const avgByObligation = obligations.map((o) => {
    const vals = buildings.map((b) => b.scores[o.key]);
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  });
  const grandAvg = Math.round(
    avgByObligation.reduce((a, b) => a + b, 0) / avgByObligation.length,
  );
  return (
    <tr style={{ background: "#fafafc" }}>
      <td
        className="sticky left-0 z-10 px-4 py-2"
        style={{
          background: "#fafafc",
          borderRight: "1px solid var(--shell-hairline)",
        }}
      >
        <div
          className="text-[10px] font-medium uppercase tracking-[0.12em]"
          style={{ color: "var(--shell-muted)" }}
        >
          District average
        </div>
      </td>
      {avgByObligation.map((v, i) => (
        <td key={obligations[i]!.key} className="px-1.5 py-1">
          <HeatCell value={v} small />
        </td>
      ))}
      <td className="px-3 py-2 text-right">
        <span
          className="font-mono text-sm tabular-nums"
          style={{ color: tintFor(grandAvg).fg }}
        >
          {grandAvg}
        </span>
      </td>
    </tr>
  );
}

function HeatCell({ value, small }: { value: number; small?: boolean }) {
  const tint = tintFor(value);
  return (
    <div
      className={`flex items-center justify-center rounded-md ${small ? "h-9" : "h-12"}`}
      style={{
        background: tint.bg,
        color: tint.fg,
        border: `1px solid ${tint.border}`,
      }}
      title={`${value}%`}
    >
      <span
        className={`font-mono ${small ? "text-[12px]" : "text-[13px]"} font-medium tabular-nums`}
      >
        {value}
      </span>
    </div>
  );
}

function tintFor(value: number) {
  if (value >= 95) return { bg: "#eef6f1", fg: "#1f6f44", border: "#dfeee6" };
  if (value >= 85) return { bg: "#f1f6f3", fg: "#3a8e60", border: "#e3eee8" };
  if (value >= 75) return { bg: "#fbf4ec", fg: "#8a6a2a", border: "#f1e4cf" };
  return { bg: "#fbeeea", fg: "#8a342a", border: "#f1d8d2" };
}

function Legend() {
  return (
    <div
      className="mt-4 flex flex-wrap items-center gap-4 rounded-lg border bg-white px-4 py-3 text-xs"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
    >
      <span>Legend:</span>
      <LegendSwatch value={97} label="≥ 95% · steady" />
      <LegendSwatch value={88} label="85–94% · watching" />
      <LegendSwatch value={80} label="75–84% · drifting" />
      <LegendSwatch value={70} label="< 75% · call today" />
      <Link
        href="#"
        className="ml-auto inline-flex items-center gap-1 font-medium"
        style={{ color: "var(--shell-accent)" }}
      >
        Open an obligation <ArrowRight size={11} strokeWidth={2} />
      </Link>
    </div>
  );
}

function LegendSwatch({ value, label }: { value: number; label: string }) {
  const t = tintFor(value);
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className="inline-block h-3 w-5 rounded-sm"
        style={{ background: t.bg, border: `1px solid ${t.border}` }}
      />
      {label}
    </span>
  );
}


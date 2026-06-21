import { PageHeader } from "@/components/shell/page-header";
import {
  complianceTrend,
  evaluationsByMonth,
  planStatusBreakdown,
} from "@/lib/sample-data";

export default function AnalyticsPage() {
  const lastCompliance = complianceTrend[complianceTrend.length - 1].value;
  const evaluationsTotal = evaluationsByMonth.reduce((s, p) => s + p.value, 0);
  const totalPlans = planStatusBreakdown.reduce((s, p) => s + p.value, 0);
  return (
    <div>
      <PageHeader
        eyebrow="Dashboard · Analytics"
        title="How the year is shaping up."
        description="Editorial charts — large numerals, sparing axes, mono for tabular figures. Hairlines do the work."
      />
      <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-8 space-y-6">
        <aside
          className="rounded-md border px-4 py-2 text-[11px]"
          style={{
            borderColor: "var(--shell-hairline)",
            background: "#fafafc",
            color: "var(--shell-muted)",
          }}
        >
          <span
            className="mr-2 inline-block rounded-sm px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.14em]"
            style={{ background: "#fdf6ec", color: "#8a6a2a" }}
          >
            Sample data
          </span>
          Charts read sample numbers. The lift binds to{" "}
          <span className="font-mono">db/queries/compliance.ts</span> for trend
          + status breakdown, and a new{" "}
          <span className="font-mono">evaluations_by_month</span> aggregate
          for the bar chart.
        </aside>
        <section
          className="grid grid-cols-1 gap-6 rounded-lg border bg-white p-6 md:grid-cols-2"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div>
            <div
              className="text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{ color: "var(--shell-accent)" }}
            >
              Compliance rate · trailing 9 months
            </div>
            <div
              className="mt-1 font-mono font-semibold tracking-tight"
              style={{ fontSize: 56, color: "var(--shell-ink)", letterSpacing: -2 }}
            >
              {lastCompliance}<span style={{ fontSize: 24, color: "var(--shell-muted)" }}>%</span>
            </div>
            <p className="mt-2 max-w-sm text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
              Up from 91% in September. Driven mostly by faster meeting-notice turnaround.
            </p>
          </div>
          <LineChart data={complianceTrend} suffix="%" />
        </section>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <section
            className="rounded-lg border bg-white p-6"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <div
              className="text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{ color: "var(--shell-muted)" }}
            >
              Plans by status
            </div>
            <div
              className="mt-1 font-mono font-semibold tracking-tight"
              style={{ fontSize: 32, color: "var(--shell-ink)" }}
            >
              {totalPlans}
            </div>
            <div className="mt-4 space-y-3">
              {planStatusBreakdown.map((p) => {
                const pct = (p.value / totalPlans) * 100;
                return (
                  <div key={p.label}>
                    <div className="flex items-baseline justify-between text-xs">
                      <span style={{ color: "var(--shell-ink)" }}>{p.label}</span>
                      <span className="font-mono" style={{ color: "var(--shell-muted)" }}>
                        {p.value} · {pct.toFixed(0)}%
                      </span>
                    </div>
                    <div
                      className="mt-1 h-1.5 w-full rounded-full"
                      style={{ background: "#f4f4f7" }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          background: barColor(p.label),
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          <section
            className="rounded-lg border bg-white p-6"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <div
              className="text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{ color: "var(--shell-muted)" }}
            >
              Evaluations completed · year-to-date
            </div>
            <div
              className="mt-1 font-mono font-semibold tracking-tight"
              style={{ fontSize: 32, color: "var(--shell-ink)" }}
            >
              {evaluationsTotal}
            </div>
            <BarChart data={evaluationsByMonth} />
          </section>
        </div>
      </div>
    </div>
  );
}

function barColor(label: string) {
  if (label.startsWith("Active")) return "#3a8e60";
  if (label.includes("Re-evaluation")) return "#c4564a";
  if (label.includes("Annual")) return "#b67623";
  if (label.startsWith("Draft")) return "#5e6ad2";
  return "#6b7280";
}

function LineChart({ data, suffix }: { data: { month: string; value: number }[]; suffix?: string }) {
  const w = 360;
  const h = 120;
  const padX = 8;
  const min = Math.min(...data.map((d) => d.value));
  const max = Math.max(...data.map((d) => d.value));
  const range = max - min || 1;
  const step = (w - padX * 2) / (data.length - 1);
  const points = data
    .map((d, i) => `${padX + i * step},${h - ((d.value - min) / range) * (h - 16) - 8}`)
    .join(" ");
  return (
    <div className="flex h-full flex-col justify-end">
      <svg width="100%" viewBox={`0 0 ${w} ${h + 24}`} preserveAspectRatio="none">
        <polyline
          fill="none"
          stroke="var(--shell-accent)"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
        {data.map((d, i) => (
          <g key={d.month}>
            <circle
              cx={padX + i * step}
              cy={h - ((d.value - min) / range) * (h - 16) - 8}
              r={2}
              fill="var(--shell-accent)"
            />
            <text
              x={padX + i * step}
              y={h + 16}
              textAnchor="middle"
              fontSize={9}
              fill="#6b7280"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              {d.month}
            </text>
          </g>
        ))}
      </svg>
      <div className="mt-1 text-right text-xs font-mono" style={{ color: "var(--shell-muted)" }}>
        {min}{suffix} → {max}{suffix}
      </div>
    </div>
  );
}

function BarChart({ data }: { data: { month: string; value: number }[] }) {
  const max = Math.max(...data.map((d) => d.value));
  return (
    <div className="mt-4 flex h-32 items-end gap-1.5">
      {data.map((d) => {
        const h = (d.value / max) * 100;
        return (
          <div key={d.month} className="flex flex-1 flex-col items-center gap-1">
            <div
              className="w-full rounded-t"
              style={{ height: `${h}%`, background: "var(--shell-accent)", opacity: 0.85 }}
              title={`${d.month}: ${d.value}`}
            />
            <span className="font-mono text-[9px]" style={{ color: "var(--shell-muted)" }}>
              {d.month}
            </span>
          </div>
        );
      })}
    </div>
  );
}

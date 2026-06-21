import { Page, PageBody, PageHeader } from "@/components/page";
import { Card } from "@/components/ui/card";
import { StatCard, type StatTone } from "@/components/ui/stat-card";
import { MeterBar, type MeterStatus } from "@/components/ui/meter-bar";
import {
  complianceTrend,
  evaluationsByMonth,
  kpis,
  planStatusBreakdown,
  type Tone,
  type TrendPoint,
} from "@/lib/sample/analytics";
import { SectionLabel } from "@/components/ui/section";
import { Num } from "@/components/ui/num";

// tone → StatCard delta tone (default | ok | warning | overdue).
const STAT_TONE: Record<Tone, StatTone> = {
  ok: "ok",
  warning: "warning",
  overdue: "overdue",
  default: "default",
};

// tone → MeterBar fill status. `default` falls through to the accent fill.
const METER_STATUS: Record<Tone, MeterStatus | undefined> = {
  ok: "ok",
  warning: "warning",
  overdue: "overdue",
  default: undefined,
};

export default function AnalyticsPage() {
  const lastCompliance = complianceTrend[complianceTrend.length - 1].value;
  const evaluationsTotal = evaluationsByMonth.reduce((s, p) => s + p.value, 0);
  const totalPlans = planStatusBreakdown.reduce((s, p) => s + p.value, 0);

  return (
    <Page>
      <PageHeader
        eyebrow="Dashboard · Analytics"
        title="How the year is shaping up."
        description="Editorial charts — large numerals, sparing axes, mono for tabular figures. Hairlines do the work; the numbers carry the story."
      />
      <PageBody>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((k) => (
            <StatCard
              key={k.label}
              label={k.label}
              value={k.value}
              unit={k.unit}
              sub={k.delta}
              tone={STAT_TONE[k.tone ?? "default"]}
              spark={k.spark}
            />
          ))}
        </div>

        {/* Hero: compliance rate + trailing-nine-month line */}
        <Card className="gap-0 p-0">
          <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-2 md:items-center">
            <div>
              <SectionLabel tone="accent">
                Compliance rate · trailing 9 months
              </SectionLabel>
              <div className="mt-2 flex items-baseline gap-1">
                <Num variant="hero">{lastCompliance}</Num>
                <span className="text-title text-muted-foreground">%</span>
              </div>
              <p className="mt-3 max-w-sm text-body leading-relaxed text-muted-foreground">
                Up from 91% in September. Most of the gain comes from faster
                meeting-notice turnaround across the team.
              </p>
            </div>
            <LineChart data={complianceTrend} suffix="%" />
          </div>
        </Card>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Plans by status — labelled meters */}
          <Card className="gap-0 p-6">
            <SectionLabel>
              Plans by status
            </SectionLabel>
            <Num variant="stat" className="mt-2">
              {totalPlans}
            </Num>
            <div className="mt-4 space-y-3">
              {planStatusBreakdown.map((p) => {
                const pct = Math.round((p.value / totalPlans) * 100);
                return (
                  <div key={p.label}>
                    <div className="flex items-baseline justify-between">
                      <span className="text-label text-foreground">{p.label}</span>
                      <Num variant="meta">
                        {p.value} · {pct}%
                      </Num>
                    </div>
                    <MeterBar
                      value={p.value}
                      max={totalPlans}
                      status={METER_STATUS[p.tone]}
                      className="mt-1.5 h-1.5"
                    />
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Evaluations completed — year-to-date bars */}
          <Card className="gap-0 p-6">
            <SectionLabel>
              Evaluations completed · year-to-date
            </SectionLabel>
            <Num variant="stat" className="mt-2">
              {evaluationsTotal}
            </Num>
            <BarChart data={evaluationsByMonth} />
          </Card>
        </div>
      </PageBody>
    </Page>
  );
}

// Editorial line chart — currentColor stroke (set via text class), mono axis
// labels, hairline gridlines. No chart library, no raw hex.
function LineChart({ data, suffix }: { data: TrendPoint[]; suffix?: string }) {
  const w = 360;
  const h = 132;
  const padX = 8;
  const padT = 10;
  const padB = 22;
  const min = Math.min(...data.map((d) => d.value));
  const max = Math.max(...data.map((d) => d.value));
  const range = max - min || 1;
  const step = (w - padX * 2) / (data.length - 1);
  const xFor = (i: number) => padX + i * step;
  const yFor = (v: number) => padT + (h - padT - padB) * (1 - (v - min) / range);
  const points = data.map((d, i) => `${xFor(i).toFixed(1)},${yFor(d.value).toFixed(1)}`).join(" ");
  const areaPoints = `${xFor(0)},${h - padB} ${points} ${xFor(data.length - 1)},${h - padB}`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="w-full text-primary"
      preserveAspectRatio="none"
      aria-hidden
    >
      {/* baseline + top hairline grid */}
      <line x1={padX} x2={w - padX} y1={h - padB} y2={h - padB} className="text-border" stroke="currentColor" strokeWidth={1} />
      <line x1={padX} x2={w - padX} y1={padT} y2={padT} className="text-border" stroke="currentColor" strokeWidth={1} strokeDasharray="2 4" />
      <polygon points={areaPoints} fill="currentColor" opacity={0.06} />
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      {data.map((d, i) => (
        <g key={d.label}>
          <circle cx={xFor(i)} cy={yFor(d.value)} r={2} fill="currentColor" />
          <text
            x={xFor(i)}
            y={h - 6}
            textAnchor="middle"
            className="fill-muted-foreground font-mono"
            style={{ fontSize: 9 }}
          >
            {d.label}
          </text>
        </g>
      ))}
      <text x={w - padX} y={padT + 2} textAnchor="end" className="fill-muted-foreground font-mono" style={{ fontSize: 9 }}>
        {max}
        {suffix}
      </text>
    </svg>
  );
}

// Editorial bar chart — accent bars via currentColor + opacity, mono labels.
function BarChart({ data }: { data: TrendPoint[] }) {
  const max = Math.max(...data.map((d) => d.value));
  return (
    <div className="mt-4 flex h-32 items-end gap-1.5 text-primary">
      {data.map((d) => (
        <div key={d.label} className="flex flex-1 flex-col items-center gap-1.5">
          <div className="flex w-full flex-1 items-end">
            <div
              className="w-full rounded-t-sm bg-current opacity-80"
              style={{ height: `${Math.max(4, (d.value / max) * 100)}%` }}
              title={`${d.label}: ${d.value}`}
            />
          </div>
          <span className="font-mono text-micro text-muted-foreground">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

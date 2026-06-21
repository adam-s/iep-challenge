import Link from "next/link";
import { ArrowLeft, Info } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Num } from "@/components/ui/num";
import { cn } from "@/lib/utils";
import { aimLine, type AimPoint, type AimSegment, type PhaseChange } from "@/lib/sample/progress";
import { SectionLabel } from "@/components/ui/section";
import { Heading } from "@/components/ui/heading";

const STAT_TONE = {
  good: "text-status-ok-fg",
  warning: "text-status-warning-fg",
  overdue: "text-status-overdue-fg",
  default: "text-foreground",
} as const;

export default function AimLinePage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Caseload · Aim line"
        title="The chart the team reads in two seconds."
        description="One probe, one aim line, the phase changes that explain the slope. The most-recited chart in special education — a trend, a goal, and the moments the intervention shifted."
      />
      <PageBody>
        <nav className="flex items-center gap-1.5 text-label text-muted-foreground">
          <Link href="/monitoring" className="inline-flex items-center gap-1 hover:underline">
            <ArrowLeft className="size-3" strokeWidth={1.75} />
            Monitoring
          </Link>
          <span>·</span>
          <span className="text-foreground">Aim line</span>
        </nav>

        <Card className="gap-0 overflow-hidden p-0">
          <header className="flex flex-col gap-3 border-b border-border px-4 py-4 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <SectionLabel className="truncate">
                {aimLine.studentName} · {aimLine.probeName}
              </SectionLabel>
              <div className="mt-0.5 text-body text-foreground">{aimLine.window}</div>
            </div>
            <Legend />
          </header>

          <div className="px-3 py-4 md:px-4">
            <AimLineChart />
          </div>

          <footer className="grid grid-cols-1 divide-y divide-border border-t border-border md:grid-cols-3 md:divide-x md:divide-y-0">
            {aimLine.stats.map((s) => (
              <div key={s.label} className="px-4 py-4">
                <SectionLabel>
                  {s.label}
                </SectionLabel>
                <div className="mt-1 flex items-baseline gap-2">
                  <Num variant="stat" className={STAT_TONE[s.tone]}>
                    {s.value}
                  </Num>
                  <span className="text-label text-muted-foreground">{s.unit}</span>
                </div>
              </div>
            ))}
          </footer>
        </Card>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card className="gap-0 overflow-hidden p-0">
            <header className="border-b border-border px-4 py-3">
              <Heading variant="card">Phase changes</Heading>
              <p className="text-label text-muted-foreground">What the team changed, and when.</p>
            </header>
            <ol className="divide-y divide-border">
              {aimLine.phases.map((p) => (
                <li key={p.week} className="flex items-baseline gap-3 px-4 py-2">
                  <span className="w-9 shrink-0 font-mono text-label text-muted-foreground">W{p.week}</span>
                  <span className="mt-1 size-2 shrink-0 rotate-45 bg-status-warning" aria-hidden />
                  <span className="text-body text-foreground">{p.label}</span>
                </li>
              ))}
            </ol>
          </Card>

          <Card className="gap-0 overflow-hidden p-0">
            <header className="flex items-center justify-between border-b border-border px-4 py-3">
              <Heading variant="card">How to read this chart</Heading>
              <Info className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
            </header>
            <ul className="space-y-2 px-4 py-3 text-label leading-relaxed text-foreground">
              <li>
                <span className="text-muted-foreground">·</span> Hollow dots are the{" "}
                <em>baseline</em> — where the student started before any intervention.
              </li>
              <li>
                <span className="text-muted-foreground">·</span> The dashed indigo line is the{" "}
                <em>aim</em> — where the trend needs to be by the end of the window.
              </li>
              <li>
                <span className="text-muted-foreground">·</span> Amber verticals mark{" "}
                <em>phase changes</em> — moments the intervention shifted.
              </li>
              <li>
                <span className="text-muted-foreground">·</span> Three points in a row above the
                aim is the decision rule for stepping down.
              </li>
            </ul>
          </Card>
        </div>
      </PageBody>
    </Page>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-micro text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-0.5 w-4 rounded bg-foreground" />
        Trend
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-0 w-4 border-t border-dashed border-primary" />
        Aim
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-3 w-px bg-status-warning" />
        Phase change
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-2 w-3 rounded-sm bg-muted ring-1 ring-border" />
        Baseline
      </span>
    </div>
  );
}

// Pure-SVG aim-line chart. All color is currentColor (set via a token text-*
// class on the parent <g>) or a token text-* class on the element itself —
// no chart library, no raw hex.
function AimLineChart() {
  const { trend, aimSegments, phases, yMin, yMax, yTicks, dateRange, aimTargetLabel } = aimLine;
  const W = 920;
  const H = 320;
  const padL = 44;
  const padR = 20;
  const padT = 28;
  const padB = 48;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const yRange = yMax - yMin;
  const weeks = trend.length;
  const step = innerW / (weeks - 1);
  const xFor = (week: number) => padL + (week - 1) * step;
  const yFor = (v: number) => padT + innerH - ((v - yMin) / yRange) * innerH;

  const trendPoints = trend.map((p) => `${xFor(p.week).toFixed(1)},${yFor(p.value).toFixed(1)}`).join(" ");
  const aimPath = aimPathOf(aimSegments, xFor, yFor);
  const lastAim = aimSegments[aimSegments.length - 1];
  const baselineWeeks = trend.filter((p) => p.baseline).map((p) => p.week);
  const baseFrom = Math.min(...baselineWeeks);
  const baseTo = Math.max(...baselineWeeks);
  const baseValues = trend.filter((p) => p.baseline).map((p) => p.value);
  const baseHi = Math.max(...baseValues) + 3;
  const baseLo = Math.min(...baseValues) - 3;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid meet"
      className="h-auto w-full"
      role="img"
      aria-label="Aim-line progress chart"
    >
      {/* Baseline band */}
      <rect
        x={xFor(baseFrom)}
        y={yFor(baseHi)}
        width={xFor(baseTo) - xFor(baseFrom)}
        height={yFor(baseLo) - yFor(baseHi)}
        className="fill-muted"
        opacity={0.7}
      />
      <text x={xFor(baseFrom) + 4} y={yFor(baseHi) - 4} className="fill-muted-foreground" style={{ fontSize: 9 }}>
        baseline {baseLo}–{baseHi} WCPM
      </text>

      {/* Y gridlines + ticks */}
      {yTicks.map((t) => (
        <g key={t}>
          <line x1={padL} x2={W - padR} y1={yFor(t)} y2={yFor(t)} className="text-border" stroke="currentColor" strokeWidth={1} opacity={0.6} />
          <text x={padL - 8} y={yFor(t) + 3} textAnchor="end" className="fill-muted-foreground font-mono" style={{ fontSize: 9 }}>
            {t}
          </text>
        </g>
      ))}
      <text x={12} y={padT - 12} className="fill-muted-foreground font-mono" style={{ fontSize: 9 }}>
        WCPM
      </text>

      {/* Phase changes */}
      {phases.map((p: PhaseChange, i) => (
        <g key={p.week} className="text-status-warning">
          <line
            x1={xFor(p.week)}
            x2={xFor(p.week)}
            y1={padT - 4}
            y2={H - padB + 4}
            stroke="currentColor"
            strokeWidth={1}
            strokeDasharray="3 3"
            opacity={0.7}
          />
          <text
            x={xFor(p.week) + 4}
            y={padT - 14 + (i % 2) * 13}
            className="fill-status-warning-fg"
            style={{ fontSize: 9 }}
          >
            ◇ {p.label}
          </text>
        </g>
      ))}

      {/* Aim line */}
      <g className="text-primary">
        <path d={aimPath} fill="none" stroke="currentColor" strokeWidth={1.5} strokeDasharray="5 4" />
        <text x={xFor(lastAim.toWeek) - 4} y={yFor(lastAim.toValue) - 8} textAnchor="end" className="fill-primary" style={{ fontSize: 9 }}>
          {aimTargetLabel}
        </text>
      </g>

      {/* Trend */}
      <polyline points={trendPoints} fill="none" className="text-foreground" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      {trend.map((p: AimPoint) => (
        <circle
          key={p.week}
          cx={xFor(p.week)}
          cy={yFor(p.value)}
          r={3}
          className={cn(p.baseline ? "fill-card text-foreground" : "fill-foreground text-foreground")}
          stroke="currentColor"
          strokeWidth={p.baseline ? 1.5 : 0}
        />
      ))}

      {/* X labels */}
      {trend.map((p) => (
        <text key={p.week} x={xFor(p.week)} y={H - padB + 16} textAnchor="middle" className="fill-muted-foreground font-mono" style={{ fontSize: 9 }}>
          W{p.week}
        </text>
      ))}
      <text x={padL} y={H - 10} className="fill-muted-foreground" style={{ fontSize: 9 }}>
        {dateRange}
      </text>
    </svg>
  );
}

function aimPathOf(
  segments: AimSegment[],
  xFor: (w: number) => number,
  yFor: (v: number) => number,
): string {
  const first = segments[0];
  let d = `M ${xFor(first.fromWeek)} ${yFor(first.fromValue)}`;
  for (const s of segments) {
    d += ` L ${xFor(s.toWeek)} ${yFor(s.toValue)}`;
  }
  return d;
}

"use client";

import { Group } from "@visx/group";
import { ParentSize } from "@visx/responsive";
import { scaleLinear, scaleLog, scaleTime } from "@visx/scale";
import { AxisBottom, AxisLeft } from "@visx/axis";
import { LinePath } from "@visx/shape";
import { extent, max as d3max, min as d3min } from "d3-array";
import { linearRegression } from "simple-statistics";
import type { CriterionType } from "@/lib/db/queries";
import { formatScore } from "@/lib/score";
import { useStudentFilter } from "./student-filter-context";

/**
 * Goal progress chart. Single Case Design conventions per WWC
 * (Kratochwill 2010), DBI four-point rule (Fuchs 2022), and ratio-
 * graph option (Kandel & Slocum 2023).
 *
 * Encodings:
 *   - Phase-banded background (alternating pale-blue + white)
 *   - Phase name rendered at the TOP of the band, uppercase letterspaced
 *   - Captured points = open-circle markers (white fill, data-color stroke)
 *   - Line per phase ONLY — never connect across phase boundaries (WWC)
 *   - Reference bands behind the chart for percent goals
 *   - Criterion line — horizontal dashed in anchor color, label right edge
 *   - Aim line — diagonal hairline from baseline → criterion at IEP end,
 *     ends in an "aim star"
 *   - Trend line — split-middle / linear regression through current phase
 *   - Decision-rule chip: "Trend below goal — consider adapting" when
 *     4 of last 4 captures below goal AND trend slope < goal slope
 *   - Empty state: no chart chrome; "Capture your first session" CTA
 */

export type ProgressPoint = {
  capturedAt: number;
  score: number;
};

export type PhaseMarker = {
  id: string;
  name: string;
  startedAt: number;
};

export type ProgressChartProps = {
  points: ProgressPoint[];
  criterionType: CriterionType;
  criterionTarget: number;
  baselineMean: number | null;
  iepStartDate: string;
  iepEndDate: string;
  phases: PhaseMarker[];
  display?: "linear" | "ratio";
  reductionGoal?: boolean;
  height?: number;
  /**
   * Explicit width — skips ParentSize. Required for deterministic
   * print rendering (printToPDF can't measure a flex parent reliably).
   * Screen callers omit this; the print route passes it.
   */
  width?: number;
  /**
   * Stable Y-axis floor/ceiling. Defaults derived if not provided.
   * Setting these is strongly preferred (Klingbeil et al.) — auto-fit
   * scaling per render reduces decision reliability.
   */
  chartFloor?: number;
  chartCeiling?: number;
};

export function ProgressChart(props: ProgressChartProps) {
  const { points, height = 320, width } = props;

  if (points.length === 0) {
    return <EmptyState />;
  }

  if (width !== undefined) {
    return (
      <div style={{ width }}>
        <ChartBody {...props} width={width} height={height} />
      </div>
    );
  }

  return (
    <div style={{ width: "100%" }}>
      <ParentSize>
        {({ width: parentWidth }) =>
          parentWidth < 200 ? null : (
            <ChartBody {...props} width={parentWidth} height={height} />
          )
        }
      </ParentSize>
    </div>
  );
}

function EmptyState() {
  return (
    <div
      style={{
        height: 220,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: "32px 24px",
        background:
          "linear-gradient(180deg, var(--color-surface) 0%, var(--color-data-bg) 100%)",
        border: "1px dashed var(--color-hairline)",
        borderRadius: 8,
        color: "var(--color-muted)",
      }}
    >
      <div
        style={{
          fontSize: 13,
          textTransform: "uppercase",
          letterSpacing: "0.12em",
          color: "var(--color-data)",
          marginBottom: 6,
          fontWeight: 600,
        }}
      >
        No captures yet
      </div>
      <div style={{ fontSize: 15, color: "var(--color-ink)", fontWeight: 500 }}>
        Run this goal to plot the first session.
      </div>
      <div style={{ marginTop: 4, fontSize: 13 }}>
        Charts populate after your first capture.
      </div>
    </div>
  );
}

function ChartBody({
  points,
  criterionType,
  criterionTarget,
  baselineMean,
  iepStartDate,
  iepEndDate,
  phases,
  display = "linear",
  reductionGoal = false,
  chartFloor,
  chartCeiling,
  width,
  height,
}: ProgressChartProps & { width: number; height: number }) {
  const { state } = useStudentFilter();
  const filtered = points.filter((p) => {
    if (state.startDate && p.capturedAt < Date.parse(state.startDate + "T00:00:00"))
      return false;
    if (state.endDate && p.capturedAt > Date.parse(state.endDate + "T23:59:59.999"))
      return false;
    return true;
  });

  // Top margin sized to hold two staggered rows of phase-band labels
  // ABOVE the data area (was 28 — labels landed inside the data and
  // collided with high-score points).
  const m = { top: 44, right: 24, bottom: 32, left: 48 };
  const innerW = Math.max(10, width - m.left - m.right);
  const innerH = Math.max(10, height - m.top - m.bottom);

  const iepStart = Date.parse(iepStartDate + "T00:00:00");
  const iepEnd = Date.parse(iepEndDate + "T23:59:59.999");
  const [pStart, pEnd] = extent(filtered, (p) => p.capturedAt);
  const xMin = Math.min(iepStart, pStart ?? iepStart);
  const xMax = Math.max(iepEnd, pEnd ?? iepEnd);
  const xScale = scaleTime({ domain: [xMin, xMax], range: [0, innerW] });

  // Stable Y-axis: prefer explicit chartFloor/chartCeiling; otherwise
  // derive but pad enough that captures don't kiss the edges.
  const dataLo = d3min(filtered, (p) => p.score) ?? 0;
  const dataHi = d3max(filtered, (p) => p.score) ?? criterionTarget;
  const yLowRaw =
    chartFloor ?? Math.min(0, dataLo, baselineMean ?? Infinity, criterionTarget);
  const yHighRaw =
    chartCeiling ??
    Math.max(criterionTarget * 1.15, dataHi, baselineMean ?? -Infinity);
  const yLow = display === "ratio" ? Math.max(0.01, yLowRaw) : yLowRaw;
  const yHigh = yHighRaw === yLow ? yLow + 1 : yHighRaw;
  const yScale =
    display === "ratio"
      ? scaleLog({ domain: [yLow, yHigh], range: [innerH, 0], base: 10 })
      : scaleLinear({ domain: [yLow, yHigh], range: [innerH, 0], nice: true });

  // --- Phase windows: derive from `phases` -------------------------
  // Bound each phase from its startedAt to the next phase's startedAt
  // (or chart end). We render the bands as alternating colors.
  const sortedPhases = phases.slice().sort((a, b) => a.startedAt - b.startedAt);
  const phaseWindows = sortedPhases.map((p, i) => ({
    id: p.id,
    name: p.name,
    start: Math.max(p.startedAt, xMin),
    end: i < sortedPhases.length - 1 ? sortedPhases[i + 1]!.startedAt : xMax,
  }));

  // --- Split data into per-phase segments (no line across phase) ---
  const sortedPoints = filtered.slice().sort((a, b) => a.capturedAt - b.capturedAt);
  const phaseForPoint = (t: number): string => {
    for (let i = phaseWindows.length - 1; i >= 0; i--) {
      if (t >= phaseWindows[i]!.start) return phaseWindows[i]!.id;
    }
    return phaseWindows[0]?.id ?? "no-phase";
  };
  const segments: ProgressPoint[][] = [];
  let cur: ProgressPoint[] = [];
  let curPhase: string | null = null;
  for (const p of sortedPoints) {
    const ph = phaseForPoint(p.capturedAt);
    if (ph !== curPhase) {
      if (cur.length > 0) segments.push(cur);
      cur = [p];
      curPhase = ph;
    } else {
      cur.push(p);
    }
  }
  if (cur.length > 0) segments.push(cur);

  // --- Trend line over current phase only --------------------------
  const currentPhaseStart =
    sortedPhases.length > 0
      ? sortedPhases.reduce<number>(
          (acc, p) => (p.startedAt <= Date.now() ? p.startedAt : acc),
          sortedPhases[0]!.startedAt,
        )
      : xMin;
  const trendInput = sortedPoints
    .filter((p) => p.capturedAt >= currentPhaseStart)
    .map((p) => [p.capturedAt, p.score] as [number, number]);
  let trend: { b: number; m: number } | null = null;
  if (trendInput.length >= 3) {
    const reg = linearRegression(trendInput);
    trend = { b: reg.b, m: reg.m };
  }

  // --- Decision rule: 4 of last 4 below goal AND trend slope < goal slope
  // Goal slope: (criterion - baseline) / (iepEnd - iepStart) per ms.
  // For reduction goals, "below" is reversed (we want fewer = lower).
  const goalSlope =
    baselineMean !== null
      ? (criterionTarget - baselineMean) / Math.max(1, iepEnd - iepStart)
      : null;
  const lastFour = sortedPoints.slice(-4);
  const allBelow =
    lastFour.length === 4 &&
    lastFour.every((p) =>
      reductionGoal ? p.score > criterionTarget : p.score < criterionTarget,
    );
  const trendUndershoots =
    trend !== null &&
    goalSlope !== null &&
    (reductionGoal ? trend.m > goalSlope : trend.m < goalSlope);
  const showDecisionChip = allBelow && trendUndershoots;

  const data = "var(--color-data)";
  const muted = "var(--color-muted)";
  const hairline = "var(--color-hairline)";
  const anchor = "var(--color-anchor)";

  // Reference bands only for percent criteria.
  const showBands = criterionType === "percent";

  return (
    <svg
      width={width}
      height={height}
      role="img"
      aria-label="Goal progress chart"
      style={{ display: "block" }}
    >
      <Group left={m.left} top={m.top}>
        {/* phase bands (alternating shades, full chart height) */}
        {phaseWindows.map((w, i) => {
          const x1 = xScale(w.start);
          const x2 = xScale(w.end);
          const bandW = Math.max(0, x2 - x1);
          const fill = i % 2 === 0 ? "var(--phase-shade-1)" : "var(--phase-shade-2)";
          // Width-aware label rendering. Short bands get truncated text;
          // very narrow bands (< 36px) drop the label entirely (the
          // hairline phase boundary still marks the transition).
          const charBudget = Math.max(0, Math.floor((bandW - 12) / 5.5));
          const showLabel = bandW >= 36 && charBudget >= 4;
          // Labels render ABOVE the data area, in the top margin.
          // Negative y in Group space = above the chart's data origin.
          // Stagger so adjacent narrow bands don't collide horizontally.
          const labelY = -10 - (i % 2 === 1 ? 12 : 0);
          const labelText =
            charBudget >= w.name.length
              ? w.name
              : `${w.name.slice(0, Math.max(2, charBudget - 1))}…`;
          return (
            <g key={w.id}>
              <rect
                x={x1}
                y={0}
                width={bandW}
                height={innerH}
                fill={fill}
              />
              {showLabel ? (
                <text
                  x={x1 + 6}
                  y={labelY}
                  fontSize={9}
                  fontFamily="var(--font-geist-sans, system-ui)"
                  fontWeight={500}
                  style={{ letterSpacing: "0.08em", textTransform: "uppercase" }}
                  fill={muted}
                >
                  <title>{w.name}</title>
                  {labelText}
                </text>
              ) : null}
            </g>
          );
        })}

        {/* reference bands for percent criteria */}
        {showBands ? (
          <>
            <rect
              x={0}
              y={yScale(1)}
              width={innerW}
              height={yScale(0.8) - yScale(1)}
              fill="var(--band-success)"
              opacity={0.5}
            />
            <rect
              x={0}
              y={yScale(0.8)}
              width={innerW}
              height={yScale(0.5) - yScale(0.8)}
              fill="var(--band-caution)"
              opacity={0.4}
            />
            <rect
              x={0}
              y={yScale(0.5)}
              width={innerW}
              height={Math.max(0, yScale(0) - yScale(0.5))}
              fill="var(--band-concern)"
              opacity={0.35}
            />
          </>
        ) : null}

        {/* y axis */}
        <AxisLeft
          scale={yScale}
          numTicks={display === "ratio" ? 6 : 5}
          stroke={hairline}
          tickStroke={hairline}
          tickFormat={(v) => formatScore(v.valueOf(), criterionType)}
          tickLabelProps={() => ({
            fill: muted,
            fontSize: 10,
            fontFamily: "var(--font-geist-mono, monospace)",
            textAnchor: "end",
            dx: -6,
            dy: 3,
          })}
        />
        {/* x axis */}
        <AxisBottom
          top={innerH}
          scale={xScale}
          numTicks={Math.max(2, Math.floor(innerW / 100))}
          stroke={hairline}
          tickStroke={hairline}
          tickLabelProps={() => ({
            fill: muted,
            fontSize: 10,
            fontFamily: "var(--font-geist-sans, system-ui)",
            textAnchor: "middle",
            dy: 14,
          })}
        />

        {/* criterion (horizontal dashed) */}
        <line
          x1={0}
          x2={innerW}
          y1={yScale(criterionTarget)}
          y2={yScale(criterionTarget)}
          stroke={anchor}
          strokeWidth={1.25}
          strokeDasharray="5 5"
        />
        <text
          x={innerW - 6}
          y={yScale(criterionTarget) - 5}
          fontSize={10}
          textAnchor="end"
          fill={anchor}
          fontFamily="var(--font-geist-sans, system-ui)"
        >
          criterion · {formatScore(criterionTarget, criterionType)}
        </text>

        {/* aim line (diagonal hairline from baseline → criterion at IEP end) */}
        {baselineMean !== null ? (
          <>
            <line
              x1={xScale(iepStart)}
              y1={yScale(baselineMean)}
              x2={xScale(iepEnd)}
              y2={yScale(criterionTarget)}
              stroke={muted}
              strokeWidth={1}
              strokeDasharray="3 4"
            />
            {/* aim star at the IEP end */}
            <Star cx={xScale(iepEnd)} cy={yScale(criterionTarget)} r={5} fill={anchor} />
          </>
        ) : null}

        {/* phase change vertical lines (subtle, only on inner boundaries) */}
        {sortedPhases.slice(1).map((p) => (
          <line
            key={p.id}
            x1={xScale(p.startedAt)}
            x2={xScale(p.startedAt)}
            y1={0}
            y2={innerH}
            stroke={hairline}
            strokeWidth={1}
          />
        ))}

        {/* per-phase line segments — WWC convention: never connect across */}
        {segments.map((seg, i) =>
          seg.length > 1 ? (
            <LinePath
              key={i}
              data={seg}
              x={(d) => xScale(d.capturedAt)}
              y={(d) => yScale(d.score)}
              stroke={data}
              strokeOpacity={0.45}
              strokeWidth={1.25}
            />
          ) : null,
        )}

        {/* points — open-circle markers */}
        {sortedPoints.map((p, i) => (
          <circle
            key={i}
            cx={xScale(p.capturedAt)}
            cy={yScale(p.score)}
            r={4}
            fill="#ffffff"
            stroke={data}
            strokeWidth={1.5}
          />
        ))}

        {/* trend line over current phase */}
        {trend && trendInput.length >= 2 ? (
          <line
            x1={xScale(trendInput[0]![0])}
            y1={yScale(
              Math.max(yLow, Math.min(yHigh, trend.m * trendInput[0]![0] + trend.b)),
            )}
            x2={xScale(trendInput[trendInput.length - 1]![0])}
            y2={yScale(
              Math.max(
                yLow,
                Math.min(
                  yHigh,
                  trend.m * trendInput[trendInput.length - 1]![0] + trend.b,
                ),
              ),
            )}
            stroke={data}
            strokeWidth={1.75}
          />
        ) : null}

        {/* decision-rule chip */}
        {showDecisionChip ? (
          <DecisionChip x={innerW - 4} y={4} reductionGoal={reductionGoal} />
        ) : null}
      </Group>
    </svg>
  );
}

function Star({ cx, cy, r, fill }: { cx: number; cy: number; r: number; fill: string }) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const ang = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    pts.push(`${cx + rad * Math.cos(ang)},${cy + rad * Math.sin(ang)}`);
  }
  return <polygon points={pts.join(" ")} fill={fill} />;
}

function DecisionChip({
  x,
  y,
  reductionGoal,
}: {
  x: number;
  y: number;
  reductionGoal: boolean;
}) {
  const text = reductionGoal
    ? "Trend above goal — consider adapting"
    : "Trend below goal — consider adapting";
  const padding = 8;
  const charW = 5.6;
  const w = padding * 2 + text.length * charW;
  return (
    <g transform={`translate(${x - w}, ${y})`}>
      <rect
        width={w}
        height={20}
        rx={4}
        fill="var(--color-warn)"
        opacity={0.95}
      />
      <text
        x={padding}
        y={14}
        fontSize={11}
        fontFamily="var(--font-geist-sans, system-ui)"
        fill="#ffffff"
      >
        {text}
      </text>
    </g>
  );
}

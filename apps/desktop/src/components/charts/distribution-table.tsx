"use client";

import { mean, median } from "d3-array";
import { linearRegression } from "simple-statistics";
import type { CriterionType } from "@/lib/db/queries";
import { formatScore } from "@/lib/score";
import { useStudentFilter } from "./student-filter-context";

/**
 * Below-chart statistics. Renders as a horizontal table of N · mean ·
 * median · last-3 mean · slope · projected-met · days-to-IEP. CR
 * LiftEd pattern (research §2.1 screenshot 8) — the table sits *below*
 * the chart and shares the chart's filter context.
 *
 * Empty state when fewer than 3 captures: prompt to keep capturing.
 */
export function DistributionTable({
  points,
  criterionType,
  criterionTarget,
  iepEndDate,
  reductionGoal = false,
}: {
  points: { capturedAt: number; score: number }[];
  criterionType: CriterionType;
  criterionTarget: number;
  iepEndDate: string;
  reductionGoal?: boolean;
}) {
  const { state } = useStudentFilter();
  const filtered = points
    .filter((p) => {
      if (state.startDate && p.capturedAt < Date.parse(state.startDate + "T00:00:00"))
        return false;
      if (state.endDate && p.capturedAt > Date.parse(state.endDate + "T23:59:59.999"))
        return false;
      return true;
    })
    .sort((a, b) => a.capturedAt - b.capturedAt);

  const n = filtered.length;
  if (n < 3) {
    return (
      <div
        style={{
          padding: "20px 18px",
          color: "var(--color-muted)",
          fontSize: 13,
          textAlign: "center",
          border: "1px dashed var(--color-hairline)",
          borderRadius: 8,
          background: "var(--color-surface)",
        }}
      >
        Capture at least 3 sessions to see distribution.
      </div>
    );
  }

  const m = mean(filtered, (p) => p.score) ?? 0;
  const md = median(filtered, (p) => p.score) ?? 0;
  const last3 = filtered.slice(-3);
  const last3Mean = mean(last3, (p) => p.score) ?? 0;

  const reg = linearRegression(filtered.map((p) => [p.capturedAt, p.score]));
  const slopePerDay = reg.m * 24 * 60 * 60 * 1000;

  // Projection: how many days at current trend to hit criterion?
  let projection: { date: string; daysAway: number } | "trend-wrong-way" | "already" =
    "trend-wrong-way";
  const lastP = filtered[filtered.length - 1]!;
  if (
    (reductionGoal && lastP.score <= criterionTarget) ||
    (!reductionGoal && lastP.score >= criterionTarget)
  ) {
    projection = "already";
  } else {
    const needed = criterionTarget - lastP.score;
    const directionRight = reductionGoal ? slopePerDay < 0 : slopePerDay > 0;
    if (directionRight && Math.abs(slopePerDay) > 1e-9) {
      const days = Math.ceil(Math.abs(needed / slopePerDay));
      const date = new Date(lastP.capturedAt + days * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      projection = { date, daysAway: days };
    }
  }

  const iepEndMs = Date.parse(iepEndDate + "T23:59:59.999");
  const daysToIep = Math.max(0, Math.ceil((iepEndMs - Date.now()) / (24 * 60 * 60 * 1000)));

  const slopeLabel =
    slopePerDay === 0
      ? "—"
      : `${slopePerDay > 0 ? "▲" : "▼"} ${formatScore(Math.abs(slopePerDay), criterionType)}/day`;

  const projectionLabel =
    projection === "already"
      ? "Criterion reached"
      : projection === "trend-wrong-way"
        ? "Trend not advancing"
        : `${projection.date} · ${projection.daysAway}d`;

  const cells: { label: string; value: string; emphasis?: "ok" | "warn" }[] = [
    { label: "Sessions", value: `${n}` },
    { label: "Mean", value: formatScore(m, criterionType) },
    { label: "Median", value: formatScore(md, criterionType) },
    { label: "Last 3 mean", value: formatScore(last3Mean, criterionType) },
    {
      label: "Trend / day",
      value: slopeLabel,
      emphasis: slopePerDay > 0 && !reductionGoal ? "ok" : slopePerDay < 0 && reductionGoal ? "ok" : "warn",
    },
    {
      label: "Projected met",
      value: projectionLabel,
      emphasis: projection === "trend-wrong-way" ? "warn" : projection === "already" ? "ok" : undefined,
    },
    { label: "Days to IEP", value: `${daysToIep}` },
  ];

  return (
    <div
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-hairline)",
        borderRadius: 8,
        display: "grid",
        gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))`,
      }}
    >
      {cells.map((c, i) => (
        <div
          key={c.label}
          style={{
            padding: "14px 16px",
            borderLeft: i === 0 ? undefined : "1px solid var(--color-hairline)",
            minWidth: 0,
          }}
        >
          <div className="label-eyebrow" style={{ paddingBottom: 6 }}>
            {c.label}
          </div>
          <div
            className="tabular-nums"
            style={{
              fontSize: 17,
              fontWeight: 600,
              color:
                c.emphasis === "ok"
                  ? "var(--color-ok)"
                  : c.emphasis === "warn"
                    ? "var(--color-warn)"
                    : "var(--color-ink)",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
            title={c.value}
          >
            {c.value}
          </div>
        </div>
      ))}
    </div>
  );
}

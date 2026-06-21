"use client";

import { useState } from "react";
import type { CriterionType } from "@/lib/db/queries";
import { formatScore } from "@/lib/score";
import { CaptureCalendar } from "@/components/charts/capture-calendar";
import { DistributionTable } from "@/components/charts/distribution-table";
import { FilterBar } from "@/components/charts/filter-bar";
import { IntervalHeatmap } from "@/components/charts/interval-heatmap";
import { PhaseHistory } from "@/components/charts/phase-history";
import { ProgressChart } from "@/components/charts/progress-chart";
import { PromptLevelArea } from "@/components/charts/prompt-level-area";
import { StudentFilterProvider } from "@/components/charts/student-filter-context";
import { TrialGrid } from "@/components/charts/trial-grid";
import { KpiStrip } from "@/components/ui/kpi-strip";
import { KpiTile } from "@/components/ui/kpi-tile";
import { linearRegression } from "simple-statistics";

type GoalProps = {
  id: string;
  nickname: string;
  name: string;
  criterionType: CriterionType;
  criterionTarget: number;
  baselineMean: number | null;
  chartFloor: number | null;
  chartCeiling: number | null;
  iepStartDate: string;
  iepEndDate: string;
  isReduction: boolean;
};

type Point = { id: string; capturedAt: number; score: number };
type PhaseProps = {
  id: string;
  name: string;
  startedOn: string;
  startedAt: number;
};

export function GoalDetailClient({
  goal,
  points,
  phases,
  templateItemKind,
  trialSessions,
  intervalSessions,
  captures,
  notes,
  addPhaseAction,
  deletePhaseFor,
}: {
  studentId: string;
  goal: GoalProps;
  points: Point[];
  phases: PhaseProps[];
  templateItemKind: string;
  trialSessions: Array<{
    capturedAt: number;
    trials: Array<{ response: "+" | "-" | "NR"; promptLevel?: string }>;
  }>;
  intervalSessions: Array<{ capturedAt: number; cells: boolean[] }>;
  captures: Array<{
    id: string;
    capturedAt: number;
    score: number;
    capturedBy: string | null;
  }>;
  notes: Array<{ capturedAt: number; text: string; by: string | null }>;
  addPhaseAction: (fd: FormData) => Promise<void>;
  deletePhaseFor: (phaseId: string) => Promise<void>;
}) {
  const [tab, setTab] = useState<"distribution" | "phases" | "captures" | "notes">(
    "distribution",
  );

  // KPI calculations
  const n = points.length;
  let trendLabel = "—";
  let trendDir: "up" | "down" | "flat" = "flat";
  let projection = "—";
  if (points.length >= 3) {
    const reg = linearRegression(points.map((p) => [p.capturedAt, p.score]));
    const slopePerDay = reg.m * 24 * 60 * 60 * 1000;
    const dir =
      Math.abs(slopePerDay) < 1e-9
        ? "flat"
        : slopePerDay > 0
          ? goal.isReduction
            ? "down"
            : "up"
          : goal.isReduction
            ? "up"
            : "down";
    trendDir = dir;
    trendLabel = `${formatScore(Math.abs(slopePerDay), goal.criterionType)}/day`;

    const last = points[points.length - 1]!;
    const needed = goal.criterionTarget - last.score;
    const heading =
      (goal.isReduction && slopePerDay < 0) ||
      (!goal.isReduction && slopePerDay > 0);
    if (
      (goal.isReduction && last.score <= goal.criterionTarget) ||
      (!goal.isReduction && last.score >= goal.criterionTarget)
    ) {
      projection = "At criterion";
    } else if (heading && Math.abs(slopePerDay) > 1e-9) {
      const days = Math.ceil(Math.abs(needed / slopePerDay));
      const d = new Date(last.capturedAt + days * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      projection = `${d} (${days}d)`;
    } else {
      projection = "Trend not advancing";
    }
  }

  return (
    <StudentFilterProvider>
      <div className="mx-auto max-w-6xl px-5 py-5 md:px-8 md:py-6 space-y-5">
        <KpiStrip>
          <KpiTile label="Sessions" value={n} />
          <KpiTile
            label="Current trend"
            value={trendLabel}
            trend={{ direction: trendDir, label: "per day" }}
            emphasis={
              (trendDir === "up" && !goal.isReduction) ||
              (trendDir === "down" && goal.isReduction)
                ? "ok"
                : trendDir === "flat"
                  ? "ink"
                  : "warn"
            }
          />
          <KpiTile label="Projected met" value={projection} emphasis="ink" />
        </KpiStrip>

        <FilterBar phases={phases} />

        <div
          style={{
            background: "var(--color-surface)",
            border: "1px solid var(--color-hairline)",
            borderRadius: 8,
            padding: "16px 18px",
          }}
        >
          <div
            className="label-eyebrow"
            style={{ paddingBottom: 10, display: "flex", justifyContent: "space-between" }}
          >
            <span>Progress</span>
            <span style={{ color: "var(--color-subtle)" }}>
              {goal.isReduction ? "reduction goal · lower is better" : "higher is better"}
            </span>
          </div>
          <ProgressChart
            points={points}
            criterionType={goal.criterionType}
            criterionTarget={goal.criterionTarget}
            baselineMean={goal.baselineMean}
            iepStartDate={goal.iepStartDate}
            iepEndDate={goal.iepEndDate}
            phases={phases.map((p) => ({
              id: p.id,
              name: p.name,
              startedAt: p.startedAt,
            }))}
            reductionGoal={goal.isReduction}
            chartFloor={goal.chartFloor ?? undefined}
            chartCeiling={goal.chartCeiling ?? undefined}
          />
        </div>

        {/* Tab strip below chart */}
        <div>
          <div
            role="tablist"
            style={{
              display: "flex",
              gap: 4,
              borderBottom: "1px solid var(--color-hairline)",
              marginBottom: 12,
            }}
          >
            {(["distribution", "phases", "captures", "notes"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                onClick={() => setTab(t)}
                style={{
                  padding: "8px 12px",
                  background: "transparent",
                  border: "none",
                  borderBottom:
                    tab === t
                      ? "2px solid var(--color-data)"
                      : "2px solid transparent",
                  color: tab === t ? "var(--color-ink)" : "var(--color-muted)",
                  fontSize: 13,
                  fontWeight: tab === t ? 600 : 500,
                  letterSpacing: "0.04em",
                  textTransform: "capitalize",
                  cursor: "pointer",
                  marginBottom: -1,
                }}
              >
                {t}
              </button>
            ))}
          </div>

          {tab === "distribution" ? (
            <DistributionTable
              points={points.map((p) => ({ capturedAt: p.capturedAt, score: p.score }))}
              criterionType={goal.criterionType}
              criterionTarget={goal.criterionTarget}
              iepEndDate={goal.iepEndDate}
              reductionGoal={goal.isReduction}
            />
          ) : null}

          {tab === "phases" ? (
            <PhaseHistory
              phases={phases.map((p) => ({
                id: p.id,
                name: p.name,
                startedOn: p.startedOn,
              }))}
              addPhaseAction={addPhaseAction}
              deletePhaseFor={deletePhaseFor}
            />
          ) : null}

          {tab === "captures" ? (
            <CapturesTable captures={captures} criterionType={goal.criterionType} />
          ) : null}

          {tab === "notes" ? <NotesList notes={notes} /> : null}
        </div>

        {/* Widget-kind-specific deep view */}
        {templateItemKind === "trial-by-trial" ? (
          <TrialGrid sessions={trialSessions} />
        ) : null}
        {templateItemKind === "trial-by-trial" && trialSessions.length > 0 ? (
          <PromptLevelArea sessions={trialSessions} />
        ) : null}
        {templateItemKind === "interval" ? (
          <IntervalHeatmap sessions={intervalSessions} />
        ) : null}

        <CaptureCalendar capturedAt={points.map((p) => p.capturedAt)} />
      </div>
    </StudentFilterProvider>
  );
}

function CapturesTable({
  captures,
  criterionType,
}: {
  captures: Array<{
    id: string;
    capturedAt: number;
    score: number;
    capturedBy: string | null;
  }>;
  criterionType: CriterionType;
}) {
  if (captures.length === 0) {
    return (
      <div
        style={{
          padding: 20,
          textAlign: "center",
          color: "var(--color-muted)",
          fontSize: 13,
          border: "1px dashed var(--color-hairline)",
          borderRadius: 8,
        }}
      >
        No captures yet.
      </div>
    );
  }
  const rows = captures.slice().sort((a, b) => b.capturedAt - a.capturedAt);
  return (
    <div
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-hairline)",
        borderRadius: 8,
        overflow: "hidden",
      }}
    >
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr style={{ borderBottom: "1px solid var(--color-hairline)" }}>
            <Th>Captured</Th>
            <Th>Score</Th>
            <Th>By</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={r.id}
              style={{
                borderTop:
                  i === 0 ? undefined : "1px solid var(--color-hairline)",
              }}
            >
              <Td>
                <span className="tabular-nums">
                  {new Date(r.capturedAt).toLocaleString(undefined, {
                    month: "short",
                    day: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </Td>
              <Td>
                <span className="tabular-nums">
                  {formatScore(r.score, criterionType)}
                </span>
              </Td>
              <Td>
                <span style={{ color: "var(--color-muted)" }}>
                  {r.capturedBy ?? "—"}
                </span>
              </Td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function NotesList({
  notes,
}: {
  notes: Array<{ capturedAt: number; text: string; by: string | null }>;
}) {
  if (notes.length === 0) {
    return (
      <div
        style={{
          padding: 20,
          textAlign: "center",
          color: "var(--color-muted)",
          fontSize: 13,
          border: "1px dashed var(--color-hairline)",
          borderRadius: 8,
        }}
      >
        No notes on captures yet.
      </div>
    );
  }
  return (
    <ul
      style={{
        listStyle: "none",
        padding: 0,
        margin: 0,
        display: "grid",
        gap: 8,
      }}
    >
      {notes.map((n, i) => (
        <li
          key={i}
          style={{
            background: "var(--color-surface)",
            border: "1px solid var(--color-hairline)",
            borderRadius: 8,
            padding: "12px 14px",
          }}
        >
          <div
            className="label-eyebrow"
            style={{ display: "flex", justifyContent: "space-between", paddingBottom: 4 }}
          >
            <span className="tabular-nums">
              {new Date(n.capturedAt).toLocaleString(undefined, {
                month: "short",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
            {n.by ? <span>{n.by}</span> : null}
          </div>
          <p style={{ margin: 0, fontSize: 14, color: "var(--color-ink)" }}>
            {n.text}
          </p>
        </li>
      ))}
    </ul>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return (
    <th
      style={{
        textAlign: "left",
        padding: "10px 14px",
        fontSize: 11,
        fontWeight: 500,
        textTransform: "uppercase",
        letterSpacing: "0.08em",
        color: "var(--color-muted)",
      }}
    >
      {children}
    </th>
  );
}

function Td({ children }: { children: React.ReactNode }) {
  return (
    <td style={{ padding: "10px 14px", color: "var(--color-ink)" }}>{children}</td>
  );
}

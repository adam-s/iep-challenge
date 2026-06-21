import { ProgressChart } from "@/components/charts/progress-chart";
import { fmtIsoDate } from "@/lib/format";
import { formatScore } from "@/lib/score";
import {
  loadCapturesTable,
  loadGoalTrajectory,
  loadStudentHeader,
  type CapturesTableData,
  type GoalTrajectoryData,
  type StudentHeaderData,
} from "./queries";
import type { ReportCell, ReportParams } from "./types";

/**
 * Cell dispatcher. Each branch resolves bindings (honoring `"@param"`
 * tokens against the URL params), loads data via queries, and renders
 * print-ready markup. All cells live in this one file for v0 —
 * extracting per-cell modules waits until the registry grows.
 */

const CONTENT_WIDTH_PX = 720; // 8.5in - 1.2in margins @ 96dpi ≈ 700px; round up

export function RenderCell({
  cell,
  params,
  reportingPeriod,
}: {
  cell: ReportCell;
  params: ReportParams;
  reportingPeriod: { from: string; to: string };
}) {
  switch (cell.kind) {
    case "student-header": {
      const studentId = resolve(cell.binding.studentId, params.studentId);
      if (!studentId) return null;
      const data = loadStudentHeader(studentId, reportingPeriod);
      return data ? <StudentHeaderCell data={data} /> : null;
    }
    case "goal-trajectory": {
      const goalId = resolve(cell.binding.goalId, params.goalId);
      if (!goalId) return null;
      const data = loadGoalTrajectory(goalId);
      return data ? <GoalTrajectoryCell data={data} /> : null;
    }
    case "captures-table": {
      const goalId = resolve(cell.binding.goalId, params.goalId);
      if (!goalId) return null;
      const data = loadCapturesTable(goalId, {
        range: reportingPeriod,
        limit: cell.binding.limit,
      });
      return data ? <CapturesTableCell data={data} /> : null;
    }
    case "narrative-block":
      return <NarrativeBlockCell text={cell.binding.text} />;
    case "signature-line":
      return <SignatureLineCell role={cell.binding.role} />;
    case "page-break":
      return <div className="report-page-break" />;
  }
}

function resolve(
  value: string,
  fallback: string | undefined,
): string | undefined {
  return value === "@param" ? fallback : value;
}

// --- cell components ---------------------------------------------------
//
// Exported for the sentinel coverage test (cells.test.tsx), which
// renders each cell with fully-sentineled data and asserts every
// schema field either appears in the output or is consciously
// allowlisted. Production code goes through RenderCell.

export function StudentHeaderCell({ data }: { data: StudentHeaderData }) {
  const { student, reportingPeriod, generatedAt } = data;
  const dobParts = student.dateOfBirth ? `· DOB ${student.dateOfBirth}` : "";
  const gradeParts = student.grade ? `· Grade ${student.grade}` : "";
  return (
    <section className="report-cell report-student-header">
      <div className="report-student-name">
        {student.firstName} {student.lastName}
      </div>
      <div className="report-student-meta">
        {[gradeParts, dobParts].filter(Boolean).join(" ")}
      </div>
      <div className="report-period-row">
        <span>
          Reporting period:{" "}
          <span className="report-mono">
            {reportingPeriod.from} → {reportingPeriod.to}
          </span>
        </span>
        <span>
          Generated <span className="report-mono">{generatedAt}</span>
        </span>
      </div>
    </section>
  );
}

export function GoalTrajectoryCell({ data }: { data: GoalTrajectoryData }) {
  const { goal, phases, points } = data;
  const nickname = goal.nickname?.trim() || goal.name.slice(0, 80);
  return (
    <section className="report-cell report-trajectory">
      <header className="report-cell-header">
        <div className="report-cell-title">{nickname}</div>
        <div className="report-cell-sub">{goal.name}</div>
      </header>
      <div className="report-trajectory-meta">
        <span>
          Target:{" "}
          <span className="report-ink">
            {formatScore(goal.criterionTarget, goal.criterionType)}
          </span>
        </span>
        <span>
          Baseline:{" "}
          <span className="report-ink">
            {goal.baselineMean !== null
              ? formatScore(goal.baselineMean, goal.criterionType)
              : "—"}
          </span>
        </span>
        <span>
          IEP: <span className="report-mono">{goal.iepStartDate}</span> →{" "}
          <span className="report-mono">{goal.iepEndDate}</span>
        </span>
        <span>
          Status:{" "}
          <span className="report-ink" style={{ textTransform: "capitalize" }}>
            {goal.status}
          </span>
        </span>
      </div>
      <div className="report-trajectory-chart">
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
            startedAt: Date.parse(p.startedOn),
          }))}
          chartFloor={goal.chartFloor ?? undefined}
          chartCeiling={goal.chartCeiling ?? undefined}
          width={CONTENT_WIDTH_PX}
          height={260}
        />
      </div>
    </section>
  );
}

export function CapturesTableCell({ data }: { data: CapturesTableData }) {
  const { goal, rows, total } = data;
  return (
    <section className="report-cell report-captures">
      <header className="report-cell-header">
        <div className="report-cell-eyebrow">
          Captures{" "}
          <span className="report-cell-count">
            {rows.length === total ? rows.length : `${rows.length} of ${total}`}
          </span>
        </div>
      </header>
      {rows.length === 0 ? (
        <div className="report-empty">No captures in this reporting period.</div>
      ) : (
        <table className="report-table">
          <colgroup>
            <col className="report-col-date" />
            <col className="report-col-score" />
            <col className="report-col-by" />
          </colgroup>
          <thead>
            <tr>
              <th className="report-th-date">Date</th>
              <th className="report-th-score">Score</th>
              <th className="report-th-by">Captured by</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="report-mono">{fmtIsoDate(r.capturedAt)}</td>
                <td className="report-td-score">
                  {r.score === null
                    ? "—"
                    : formatScore(r.score, goal.criterionType)}
                </td>
                <td>{r.capturedBy ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function NarrativeBlockCell({ text }: { text: string }) {
  return (
    <section className="report-cell report-narrative">
      <p>{text}</p>
    </section>
  );
}

function SignatureLineCell({ role }: { role: string }) {
  const label = role.charAt(0).toUpperCase() + role.slice(1);
  return (
    <section className="report-cell report-signature">
      <div className="report-signature-row">
        <div className="report-signature-line" />
        <div className="report-signature-meta">
          <span className="report-cell-eyebrow">{label} signature</span>
          <span className="report-signature-date">
            Date <span className="report-signature-rule" />
          </span>
        </div>
      </div>
    </section>
  );
}


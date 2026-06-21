import { notFound } from "next/navigation";
import { PrintReady } from "@/app/print/print-ready";
import { getStudent, listGoalsForStudent } from "@/lib/db/queries";
import { RenderCell } from "@/lib/reports/cells";
import { defaultReportingPeriod, loadGoalTrajectory } from "@/lib/reports/queries";
import { getReportTemplate } from "@/lib/reports/templates";
import type { ReportCell, ReportParams } from "@/lib/reports/types";

export const dynamic = "force-dynamic";

type SearchParams = {
  studentId?: string;
  goalId?: string;
  rangeFrom?: string;
  rangeTo?: string;
};

export default async function PrintReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ templateId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { templateId } = await params;
  const sp = await searchParams;

  const template = getReportTemplate(templateId);
  if (!template) notFound();

  // Infer studentId + goal nickname from goalId when only the goal is
  // given (most single-goal exports pass goalId only). The student/goal
  // pair also drives the page footer so any stray printed page
  // identifies the right child.
  let studentId = sp.studentId;
  let goalNickname: string | null = null;
  if (sp.goalId) {
    const data = loadGoalTrajectory(sp.goalId);
    if (data) {
      studentId = studentId ?? data.goal.studentId;
      goalNickname = data.goal.nickname?.trim() || data.goal.name.slice(0, 60);
    }
  }
  const student = studentId ? getStudent(studentId) : undefined;
  const studentLabel = student
    ? `${student.lastName}, ${student.firstName}`
    : null;
  const footerLabel = [studentLabel, goalNickname].filter(Boolean).join(" · ");

  const reportingPeriod =
    sp.rangeFrom && sp.rangeTo
      ? { from: sp.rangeFrom, to: sp.rangeTo }
      : defaultReportingPeriod(90);

  const resolved: ReportParams = {
    studentId,
    goalId: sp.goalId,
    rangeFrom: reportingPeriod.from,
    rangeTo: reportingPeriod.to,
  };

  // Multi-goal fan-out: cells whose binding uses the `"@goals"`
  // sentinel get cloned once per goal of the student (active OR met,
  // skipping discontinued — those are formally closed and don't belong
  // on a progress report). Goals sorted active-first so the visible
  // work shows first.
  const fanGoals =
    studentId && template.sections.some(isFanCell)
      ? listGoalsForStudent(studentId)
          .filter((g) => g.status !== "discontinued")
          .sort((a, b) => (a.status === b.status ? 0 : a.status === "active" ? -1 : 1))
      : [];

  const expandedSections: ReportCell[] = [];
  for (const cell of template.sections) {
    if (isFanCell(cell)) {
      if (fanGoals.length === 0) {
        // Empty state — never let the report render as just a header
        // and signature lines. The teacher exporting this needs to
        // know WHY there's no data.
        expandedSections.push({
          kind: "narrative-block",
          id: `${cell.id}-empty`,
          binding: {
            text: "No goals to report for this period. Goals must be active or met (discontinued goals are not included).",
          },
        });
      } else {
        fanGoals.forEach((goal, i) => {
          if (i > 0) {
            expandedSections.push({
              kind: "page-break",
              id: `pb-${cell.id}-${goal.id}`,
            });
          }
          expandedSections.push({
            kind: "goal-trajectory",
            id: `${cell.id}-${goal.id}-traj`,
            binding: { goalId: goal.id },
          });
          // Only include captures-table on the IEP progress report,
          // not the parent-summary (which keeps to narrative + chart).
          if (template.id === "iep-progress-report") {
            expandedSections.push({
              kind: "captures-table",
              id: `${cell.id}-${goal.id}-cap`,
              binding: { goalId: goal.id, limit: 16 },
            });
          }
        });
      }
    } else {
      expandedSections.push(cell);
    }
  }

  return (
    <>
      {expandedSections.map((cell) => (
        <RenderCell
          key={cell.id}
          cell={cell}
          params={resolved}
          reportingPeriod={reportingPeriod}
        />
      ))}
      <footer className="report-footer">
        <span>{footerLabel || template.name}</span>
        <span className="report-footer-pages" />
      </footer>
      <PrintReady />
    </>
  );
}

/**
 * A "fan" cell is a goal-trajectory cell whose binding uses the
 * `"@goals"` sentinel — meaning "render one per active goal of the
 * student." The route expands these before dispatch.
 */
function isFanCell(cell: ReportCell): boolean {
  return cell.kind === "goal-trajectory" && cell.binding.goalId === "@goals";
}

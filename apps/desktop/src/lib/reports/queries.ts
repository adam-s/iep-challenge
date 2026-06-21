import {
  getGoal,
  getStudent,
  getTemplate,
  listPhases,
  listResults,
  type AssessmentResult,
  type AssessmentTemplate,
  type Goal,
  type GoalPhase,
  type Student,
} from "@/lib/db/queries";
import { fmtIsoDate } from "@/lib/format";
import { getGoalProgressPoints, scoreResult } from "@/lib/score";

/**
 * Resolved per-cell data. The print route loops the template's
 * sections and asks for each cell's payload up-front, then renders.
 * Server-only — runs inside the print route's server component.
 */

export type StudentHeaderData = {
  student: Student;
  reportingPeriod: { from: string; to: string };
  generatedAt: string;
};

export type GoalTrajectoryData = {
  goal: Goal;
  template: AssessmentTemplate | undefined;
  phases: GoalPhase[];
  points: Array<{ capturedAt: number; score: number }>;
};

export type CapturesTableRow = {
  id: string;
  capturedAt: number;
  score: number | null;
  capturedBy: string | null;
};

export type CapturesTableData = {
  goal: Goal;
  rows: CapturesTableRow[];
  total: number;
};

export function loadStudentHeader(
  studentId: string,
  range: { from: string; to: string },
): StudentHeaderData | null {
  const student = getStudent(studentId);
  if (!student) return null;
  return {
    student,
    reportingPeriod: range,
    generatedAt: fmtIsoDate(new Date()),
  };
}

export function loadGoalTrajectory(goalId: string): GoalTrajectoryData | null {
  const goal = getGoal(goalId);
  if (!goal) return null;
  const template = getTemplate(goal.templateId);
  const items = template?.items ?? [];
  const phases = listPhases(goalId);
  const results = listResults({ goalId });
  const points = getGoalProgressPoints(goal, results, items);
  return { goal, template, phases, points };
}

export function loadCapturesTable(
  goalId: string,
  opts: { range?: { from: string; to: string }; limit?: number } = {},
): CapturesTableData | null {
  const goal = getGoal(goalId);
  if (!goal) return null;
  const template = getTemplate(goal.templateId);
  const items = template?.items ?? [];
  const fromMs = opts.range?.from ? Date.parse(opts.range.from) : 0;
  const toMs = opts.range?.to ? Date.parse(opts.range.to) + DAY : Number.MAX_SAFE_INTEGER;

  const results: AssessmentResult[] = listResults({ goalId });
  const filtered = results
    .filter((r) => r.capturedAt >= fromMs && r.capturedAt < toMs)
    .sort((a, b) => b.capturedAt - a.capturedAt);
  const sliced = opts.limit ? filtered.slice(0, opts.limit) : filtered;
  return {
    goal,
    rows: sliced.map((r) => ({
      id: r.id,
      capturedAt: r.capturedAt,
      score: scoreResult(r.values, items, goal.criterionType),
      capturedBy: r.capturedBy,
    })),
    total: filtered.length,
  };
}

const DAY = 24 * 60 * 60 * 1000;

export function defaultReportingPeriod(days = 90): { from: string; to: string } {
  const today = new Date();
  const past = new Date(today.getTime() - days * DAY);
  return { from: fmtIsoDate(past), to: fmtIsoDate(today) };
}

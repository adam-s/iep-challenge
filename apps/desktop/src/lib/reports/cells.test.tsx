import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Goal, Student } from "@/lib/db/queries";
import type {
  CapturesTableData,
  GoalTrajectoryData,
  StudentHeaderData,
} from "./queries";

/**
 * Sentinel coverage — the schema/PDF drift tripwire.
 *
 * Every field of Goal and Student is either:
 *   (a) a RENDERED field — given a unique sentinel value and asserted
 *       to appear in the print cells' HTML output, or
 *   (b) an OMITTED field — consciously allowlisted with the reason.
 *
 * The `_covered` type assertions below make this exhaustive at
 * COMPILE time: adding a column to the schema fails `pnpm typecheck`
 * until the new field is classified, and a renderer that stops
 * emitting a rendered field fails the runtime assertions. Either way,
 * "added a field, forgot the PDF" can no longer happen silently.
 */

// The chart is geometry, not text — sentinels can't be asserted
// against SVG paths. Charted fields are listed as such below and the
// mock records what the cell passes in, so charted-field coverage is
// still asserted (as props), just not as markup.
const chartProps: Record<string, unknown>[] = [];
vi.mock("@/components/charts/progress-chart", () => ({
  ProgressChart: (props: Record<string, unknown>) => {
    chartProps.push(props);
    return <svg data-testid="chart" />;
  },
}));

// Imported after the mock so cells.tsx picks up the stub.
const { CapturesTableCell, GoalTrajectoryCell, StudentHeaderCell } =
  await import("./cells");

// --- Goal ----------------------------------------------------------------

// criterionType "count" keeps formatScore output literal (toFixed(0)),
// so numeric sentinels survive into the markup unchanged.
const GOAL_RENDERED = {
  name: "SENTINEL-GOAL-NAME",
  nickname: "SENTINEL-GOAL-NICKNAME",
  criterionTarget: 87311,
  baselineMean: 65422,
  iepStartDate: "2031-01-15",
  iepEndDate: "2032-02-16",
  status: "discontinued",
} as const;

// Fields charted via ProgressChart props rather than rendered as text.
const GOAL_CHARTED = {
  criterionType: "count",
  chartFloor: 11189,
  chartCeiling: 99177,
} as const;

const GOAL_OMITTED = [
  "id", // internal key
  "studentId", // lookup-only
  "templateId", // lookup-only
  "createdAt", // metadata, intentionally unprinted
  "updatedAt", // metadata, intentionally unprinted
  // KNOWN GAP: the mastery streak requirement ("3 consecutive
  // sessions at target") is part of the goal's criterion but absent
  // from the PDF. Render it in GoalTrajectoryCell's meta row to
  // close this, then move it to GOAL_RENDERED.
  "criterionConsecutive",
] as const;

type GoalUncovered = Exclude<
  keyof Goal,
  | keyof typeof GOAL_RENDERED
  | keyof typeof GOAL_CHARTED
  | (typeof GOAL_OMITTED)[number]
>;
// Compile-time exhaustiveness: a new Goal column makes this line fail
// typecheck until the field is classified above.
const _goalCovered: GoalUncovered extends never ? true : GoalUncovered = true;
void _goalCovered;

const GOAL: Goal = {
  id: "goal-1",
  studentId: "student-1",
  templateId: "template-1",
  criterionConsecutive: 3,
  createdAt: 0,
  updatedAt: 0,
  ...GOAL_RENDERED,
  ...GOAL_CHARTED,
};

// --- Student ---------------------------------------------------------------

const STUDENT_RENDERED = {
  firstName: "SENTINEL-FIRST-NAME",
  lastName: "SENTINEL-LAST-NAME",
  dateOfBirth: "2033-03-17",
  grade: "SENTINEL-GRADE",
} as const;

const STUDENT_OMITTED = [
  "id", // internal key
  "createdAt", // metadata, intentionally unprinted
  "updatedAt", // metadata, intentionally unprinted
  // KNOWN GAP: teacher-entered notes never reach any report. If notes
  // should print, add them to StudentHeaderCell and move this up.
  "notes",
] as const;

type StudentUncovered = Exclude<
  keyof Student,
  keyof typeof STUDENT_RENDERED | (typeof STUDENT_OMITTED)[number]
>;
const _studentCovered: StudentUncovered extends never
  ? true
  : StudentUncovered = true;
void _studentCovered;

const STUDENT: Student = {
  id: "student-1",
  notes: null,
  createdAt: 0,
  updatedAt: 0,
  ...STUDENT_RENDERED,
};

// --- tests -----------------------------------------------------------------

describe("print cells render every non-allowlisted schema field", () => {
  it("StudentHeaderCell renders all rendered Student fields", () => {
    const data: StudentHeaderData = {
      student: STUDENT,
      reportingPeriod: { from: "2030-09-01", to: "2030-12-20" },
      generatedAt: "2030-12-21",
    };
    const html = renderToStaticMarkup(<StudentHeaderCell data={data} />);
    for (const [field, sentinel] of Object.entries(STUDENT_RENDERED)) {
      expect(html, `student.${field} missing from print output`).toContain(
        String(sentinel),
      );
    }
    expect(html).toContain("2030-09-01");
    expect(html).toContain("2030-12-20");
    expect(html).toContain("2030-12-21");
  });

  it("GoalTrajectoryCell renders all rendered Goal fields and charts the charted ones", () => {
    chartProps.length = 0;
    const data: GoalTrajectoryData = {
      goal: GOAL,
      template: undefined,
      phases: [],
      points: [],
    };
    const html = renderToStaticMarkup(<GoalTrajectoryCell data={data} />);
    for (const [field, sentinel] of Object.entries(GOAL_RENDERED)) {
      expect(html, `goal.${field} missing from print output`).toContain(
        String(sentinel),
      );
    }
    // Charted fields must at least reach the chart.
    expect(chartProps).toHaveLength(1);
    const props = chartProps[0]!;
    expect(props.criterionType).toBe(GOAL_CHARTED.criterionType);
    expect(props.chartFloor).toBe(GOAL_CHARTED.chartFloor);
    expect(props.chartCeiling).toBe(GOAL_CHARTED.chartCeiling);
  });

  it("CapturesTableCell renders every capture row field", () => {
    const capturedAt = Date.parse("2031-06-05T12:00:00");
    const data: CapturesTableData = {
      goal: GOAL,
      rows: [
        {
          id: "row-1",
          capturedAt,
          score: 73199,
          capturedBy: "SENTINEL-CAPTURED-BY",
        },
      ],
      total: 1,
    };
    const html = renderToStaticMarkup(<CapturesTableCell data={data} />);
    expect(html, "capturedAt missing").toContain("2031-06-05");
    expect(html, "score missing").toContain("73199");
    expect(html, "capturedBy missing").toContain("SENTINEL-CAPTURED-BY");
  });
});

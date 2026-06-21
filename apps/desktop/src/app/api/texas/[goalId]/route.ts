import { NextResponse } from "next/server";
import { getGoal, getStudent, getTemplate, listResults } from "@/lib/db/queries";
import { fillAbcForm } from "@/lib/reports/texas/abc";
import { fillDurationForm } from "@/lib/reports/texas/duration";
import { fillFrequencyForm } from "@/lib/reports/texas/frequency";
import { fillIntervalForm } from "@/lib/reports/texas/interval";
import { fillTaskAnalysisForm } from "@/lib/reports/texas/task-analysis";
import { fillTrialByTrialForm } from "@/lib/reports/texas/trial-by-trial";

export const dynamic = "force-dynamic";

/**
 * Widget kinds with a TEA form filler shipped. Used by the dispatcher
 * here and by the goal-detail trigger to know when to render the link.
 *
 * All six TEA-issued templates have a filler. The dispatcher picks
 * the right one based on the goal's primary widget kind.
 */
export const TEXAS_SUPPORTED_KINDS = new Set<string>([
  "frequency",
  "trial-by-trial",
  "duration",
  "interval",
  "task-analysis",
  "abc",
]);

/**
 * Engine A — Texas state form export. Streams a byte-identical TEA PDF
 * with the goal's captures filled into the official form's geometry.
 *
 * Per-template fillers live as siblings under `@/lib/reports/texas/`
 * and get dispatched below by the goal's primary widget kind. The
 * remaining 4 templates (duration, interval, task-analysis, abc)
 * land as additional cases here.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ goalId: string }> },
) {
  const { goalId } = await params;
  const goal = getGoal(goalId);
  if (!goal) return notFound("goal not found");
  const student = getStudent(goal.studentId);
  if (!student) return notFound("student not found");
  const template = getTemplate(goal.templateId);
  if (!template) return notFound("template not found");

  const primary = template.items[0];
  if (!primary) return notFound("template has no widgets");

  const results = listResults({ goalId }).sort(
    (a, b) => a.capturedAt - b.capturedAt,
  );
  const studentDisplay = `${student.firstName} ${student.lastName}`;

  const args = [goal, template.items, results, studentDisplay] as const;
  let pdfBytes: Uint8Array;
  switch (primary.kind) {
    case "frequency":
      pdfBytes = await fillFrequencyForm(...args);
      break;
    case "trial-by-trial":
      pdfBytes = await fillTrialByTrialForm(...args);
      break;
    case "duration":
      pdfBytes = await fillDurationForm(...args);
      break;
    case "interval":
      pdfBytes = await fillIntervalForm(...args);
      break;
    case "task-analysis":
      pdfBytes = await fillTaskAnalysisForm(...args);
      break;
    case "abc":
      pdfBytes = await fillAbcForm(...args);
      break;
    default:
      return NextResponse.json(
        {
          error: `Texas form fill not yet implemented for widget "${primary.kind}". Supported: ${[...TEXAS_SUPPORTED_KINDS].join(", ")}.`,
        },
        { status: 422 },
      );
  }

  const safeStudent = `${student.lastName}_${student.firstName}`.replace(
    /[^a-zA-Z0-9._-]+/g,
    "_",
  );
  const safeGoal = (goal.nickname || goal.name)
    .slice(0, 40)
    .replace(/[^a-zA-Z0-9._-]+/g, "_");
  const filename = `${safeStudent}__${safeGoal}__${primary.kind}.pdf`;

  return new NextResponse(
    new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    },
  );
}

function notFound(message: string) {
  return NextResponse.json({ error: message }, { status: 404 });
}

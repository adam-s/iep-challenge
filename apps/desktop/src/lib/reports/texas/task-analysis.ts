/**
 * Engine A — Texas SPED Support Task Analysis form.
 *
 * Fills `public/forms/texas/task-analysis.pdf` with one form per
 * captured session (the form is single-session, not multi-row). The
 * task-analysis widget records an ordered support-level list per
 * step; we render them in a 10-row 2-column table (Step | Support
 * Code) plus a rubric-level summary at the top.
 *
 * Geometry lifted from the prototype's calibrated coords.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { PDF } from "@libpdf/core";
import type { AssessmentResult, Goal } from "@/lib/db/queries";
import type { TemplateItem } from "@iep/widgets";
import { draw } from "./_helpers";

const GEOMETRY = {
  cols: { Steps: 80, SupportCode: 470 },
  firstRowTopY: 215,
  rowStride: 31,
  maxRowsPerPage: 10,
  goal: { topY: 134, x: 100 },
  date: { topY: 148, x: 100 },
  rubricLevel: { topY: 148, x: 230 },
  notes: { topY: 538, x: 80 },
};

export async function fillTaskAnalysisForm(
  goal: Goal,
  templateItems: TemplateItem[],
  results: AssessmentResult[],
  studentDisplay: string,
): Promise<Uint8Array> {
  const tplPath = path.join(
    process.cwd(),
    "public",
    "forms",
    "texas",
    "task-analysis.pdf",
  );
  const bytes = await fs.readFile(tplPath);
  const pdf = await PDF.load(new Uint8Array(bytes));

  const primary = templateItems[0];
  // Task Analysis renders ONE captured session per form. Pick the most
  // recent if multiple results exist; an iter-5e+ pass could clone pages
  // for full session history if needed.
  const latest = results.at(-1);
  if (!primary || !latest) return pdf.save();

  const row = projectResult(latest, primary.instanceId, primary);
  const allPages = pdf.getPages();
  const page = allPages[0]!;
  const headerText = `${studentDisplay} · ${goal.nickname?.trim() || goal.name.slice(0, 100)}`;

  draw(page, headerText, GEOMETRY.goal.topY, GEOMETRY.goal.x, 10);
  draw(page, row.date, GEOMETRY.date.topY, GEOMETRY.date.x, 10);
  draw(page, row.rubricLevel, GEOMETRY.rubricLevel.topY, GEOMETRY.rubricLevel.x, 11, {
    bold: true,
  });

  for (let i = 0; i < row.steps.length && i < GEOMETRY.maxRowsPerPage; i++) {
    const step = row.steps[i]!;
    const y = GEOMETRY.firstRowTopY + i * GEOMETRY.rowStride;
    draw(page, step.name, y, GEOMETRY.cols.Steps, 10);
    draw(page, step.code, y, GEOMETRY.cols.SupportCode, 11, {
      bold: true,
      align: "center",
    });
  }

  if (row.notes) {
    draw(page, row.notes, GEOMETRY.notes.topY, GEOMETRY.notes.x, 10);
  }

  return pdf.save();
}

type TaskStep = { name: string; code: string };
type TaskRow = {
  date: string;
  rubricLevel: string;
  steps: TaskStep[];
  notes: string | null;
};

function projectResult(
  result: AssessmentResult,
  instanceId: string,
  item: TemplateItem,
): TaskRow {
  const v = (result.values[instanceId] ?? {}) as Record<string, unknown>;
  const supports = (v.supports ?? []) as string[];
  const config = (item.config ?? {}) as { steps?: string[] };
  const stepNames = config.steps ?? supports.map((_, i) => `Step ${i + 1}`);
  const total = supports.length;
  const indep = supports.filter((s) => s === "independent").length;
  const pct = total > 0 ? Math.round((indep / total) * 100) : 0;
  return {
    date: formatDate(new Date(result.capturedAt)),
    rubricLevel: total > 0 ? `${indep}/${total} I (${pct}%)` : "—",
    steps: supports.map((level, i) => ({
      name: stepNames[i] ?? `Step ${i + 1}`,
      code: promptCode(level),
    })),
    notes: (v.notes as string | undefined) ?? null,
  };
}

function promptCode(level: string): "I" | "V" | "G" | "M" | "P" {
  switch (level) {
    case "independent":
      return "I";
    case "verbal":
      return "V";
    case "gestural":
      return "G";
    case "model":
      return "M";
    case "partial_physical":
    case "full_physical":
    case "physical":
      return "P";
    default:
      return "I";
  }
}

function formatDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
}

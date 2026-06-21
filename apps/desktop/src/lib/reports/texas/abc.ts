/**
 * Engine A — Texas SPED Support A-B-C Recording form.
 *
 * Fills `public/forms/texas/abc.pdf` — LANDSCAPE letter, 6-column
 * incident table (Date/Time | Setting | Antecedent | Behavior |
 * Consequence | Effect). Each captured session's `incidents` array
 * flattens into rows; multiple sessions stack and page-break.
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
  cols: {
    DateTime: 85,
    Setting: 186,
    Antecedent: 290,
    Behavior: 410,
    Consequence: 515,
    Effect: 646,
  },
  firstRowTopY: 247,
  rowStride: 22,
  maxRowsPerPage: 11,
};

export async function fillAbcForm(
  _goal: Goal,
  templateItems: TemplateItem[],
  results: AssessmentResult[],
  _studentDisplay: string,
): Promise<Uint8Array> {
  const tplPath = path.join(
    process.cwd(),
    "public",
    "forms",
    "texas",
    "abc.pdf",
  );
  const bytes = await fs.readFile(tplPath);
  const pdf = await PDF.load(new Uint8Array(bytes));

  const primary = templateItems[0];
  const rows = primary ? results.flatMap((r) => projectResult(r, primary.instanceId)) : [];

  const pageCount = Math.max(1, Math.ceil(rows.length / GEOMETRY.maxRowsPerPage));
  if (pageCount > 1) {
    const extras = Array.from({ length: pageCount - 1 }, () => 0);
    await pdf.copyPagesFrom(pdf, extras);
  }

  const allPages = pdf.getPages();
  for (let p = 0; p < pageCount; p++) {
    const page = allPages[p]!;
    for (let r = 0; r < GEOMETRY.maxRowsPerPage; r++) {
      const idx = p * GEOMETRY.maxRowsPerPage + r;
      const row = rows[idx];
      if (!row) break;
      const y = GEOMETRY.firstRowTopY + r * GEOMETRY.rowStride;
      draw(page, row.dateTime, y, GEOMETRY.cols.DateTime, 9);
      draw(page, row.setting, y, GEOMETRY.cols.Setting, 9);
      draw(page, row.antecedent, y, GEOMETRY.cols.Antecedent, 9);
      draw(page, row.behavior, y, GEOMETRY.cols.Behavior, 9);
      draw(page, row.consequence, y, GEOMETRY.cols.Consequence, 9);
      draw(page, row.effect, y, GEOMETRY.cols.Effect, 9);
    }
  }

  return pdf.save();
}

type AbcRow = {
  dateTime: string;
  setting: string | null;
  antecedent: string | null;
  behavior: string | null;
  consequence: string | null;
  effect: string | null;
};

function projectResult(result: AssessmentResult, instanceId: string): AbcRow[] {
  const v = (result.values[instanceId] ?? {}) as Record<string, unknown>;
  const incidents = (v.incidents ?? []) as Array<{
    capturedAt?: string;
    setting?: string;
    antecedent?: string;
    behavior?: string;
    consequence?: string;
    effect?: string;
  }>;
  return incidents.map((inc) => ({
    dateTime: inc.capturedAt
      ? formatDateTime(inc.capturedAt)
      : formatDateTime(new Date(result.capturedAt).toISOString()),
    setting: inc.setting ?? null,
    antecedent: inc.antecedent ?? null,
    behavior: inc.behavior ?? null,
    consequence: inc.consequence ?? null,
    effect: inc.effect ?? null,
  }));
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${mm}/${dd}/${yy} ${hh}:${mi}`;
}

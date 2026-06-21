/**
 * Engine A — Texas SPED Support Interval Recording form.
 *
 * Fills `public/forms/texas/interval.pdf` with one row per captured
 * session for goals whose primary widget is "interval". The widget
 * value records `cells: boolean[]` (10 interval cells) + `method`
 * ("MTS" | "WI" | "PI"). Each cell renders as an X (observed) or
 * blank (not observed) at one of 10 fixed x-coords.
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
    Date: 80,
    Setting: 130,
    Length: 196,
    Interval: 263,
    cells: [320, 340, 361, 382, 403, 424, 446, 467, 488, 509],
    Total: 530,
  },
  firstRowTopY: 465,
  rowStride: 22,
  maxRowsPerPage: 8,
  targetBehavior: { topY: 404, x: 305 },
  method: { topY: 378, x: 305 },
};

const METHOD_LABEL: Record<string, string> = {
  MTS: "Momentary Time Sampling (MTS)",
  WI: "Whole Interval Recording (WI)",
  PI: "Partial Interval Recording (PI)",
};

export async function fillIntervalForm(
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
    "interval.pdf",
  );
  const bytes = await fs.readFile(tplPath);
  const pdf = await PDF.load(new Uint8Array(bytes));

  const primary = templateItems[0];
  const rows = primary
    ? results.map((r) => projectResult(r, primary.instanceId))
    : [];

  const pageCount = Math.max(1, Math.ceil(rows.length / GEOMETRY.maxRowsPerPage));
  if (pageCount > 1) {
    const extras = Array.from({ length: pageCount - 1 }, () => 0);
    await pdf.copyPagesFrom(pdf, extras);
  }

  const header = `${studentDisplay} · ${goal.nickname?.trim() || goal.name.slice(0, 80)}`;
  const method = rows.find((r) => r.method)?.method ?? null;

  const allPages = pdf.getPages();
  for (let p = 0; p < pageCount; p++) {
    const page = allPages[p]!;
    draw(page, header, GEOMETRY.targetBehavior.topY, GEOMETRY.targetBehavior.x, 10);
    // Method shown once on page 1 next to the Target Behavior line.
    if (p === 0 && method && METHOD_LABEL[method]) {
      draw(
        page,
        `Selected method: ${METHOD_LABEL[method]}`,
        GEOMETRY.method.topY,
        GEOMETRY.method.x,
        9,
        { bold: true },
      );
    }

    for (let r = 0; r < GEOMETRY.maxRowsPerPage; r++) {
      const idx = p * GEOMETRY.maxRowsPerPage + r;
      const row = rows[idx];
      if (!row) break;
      const y = GEOMETRY.firstRowTopY + r * GEOMETRY.rowStride;
      draw(page, row.date, y, GEOMETRY.cols.Date, 8);
      draw(page, row.setting, y, GEOMETRY.cols.Setting, 9);
      draw(page, row.length, y, GEOMETRY.cols.Length, 9);
      draw(page, row.intervalDuration, y, GEOMETRY.cols.Interval, 9);
      for (let i = 0; i < row.cells.length && i < GEOMETRY.cols.cells.length; i++) {
        if (row.cells[i]) {
          draw(page, "X", y, GEOMETRY.cols.cells[i]!, 10, {
            bold: true,
            align: "center",
          });
        }
      }
      draw(page, row.total, y, GEOMETRY.cols.Total, 10, { bold: true });
    }
  }

  return pdf.save();
}

type IntervalRow = {
  date: string;
  setting: string | null;
  length: string | null;
  intervalDuration: string | null;
  cells: boolean[];
  total: string;
  method: string | null;
};

function projectResult(result: AssessmentResult, instanceId: string): IntervalRow {
  const v = (result.values[instanceId] ?? {}) as Record<string, unknown>;
  const cells = (v.cells ?? []) as boolean[];
  const observed = cells.filter(Boolean).length;
  const total = cells.length;
  return {
    date: formatShortDate(new Date(result.capturedAt)),
    setting: (v.setting as string | undefined) ?? null,
    length: v.observationMinutes != null ? String(v.observationMinutes) : null,
    intervalDuration: v.intervalSeconds != null ? `${v.intervalSeconds}s` : null,
    cells,
    total: total > 0 ? `${observed}/${total}` : "",
    method: (v.method as string | undefined) ?? null,
  };
}

function formatShortDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${mm}/${dd}/${yy}`;
}

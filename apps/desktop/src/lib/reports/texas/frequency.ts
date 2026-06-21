/**
 * Engine A — Texas SPED Support Frequency Recording form.
 *
 * Fills the official PDF at `public/forms/texas/frequency.pdf` with one
 * row per capture for goals whose primary widget is "frequency".
 * Geometry (column x's, first row y, row stride) is lifted from the
 * iep-assessment prototype's calibrated coordinates (5 iterations
 * verified against the published Feb 2025 template).
 *
 * Built on [@libpdf/core](https://github.com/LibPDF-js/core).
 * Shared text-drawing primitives live in `./_helpers.ts`.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { PDF } from "@libpdf/core";
import type { AssessmentResult, Goal } from "@/lib/db/queries";
import { fmtIsoTime } from "@/lib/format";
import type { TemplateItem } from "@iep/widgets";
import { draw } from "./_helpers";

const GEOMETRY = {
  cols: {
    Date: 79,
    Time: 112,
    Setting: 159,
    Length: 225,
    Tally: 320,
    Total: 495,
  },
  // Per-row top-y in PDF top-down coords. The TEA form's row heights
  // aren't perfectly uniform — a uniform `firstRowY + r*stride` lands
  // on the cell dividers for rows 4 and 9 specifically (the form has
  // slightly thicker hairlines there). Explicit array nudges only
  // those two; the other 7 use the original stride-18 spacing.
  rowTopYs: [232, 250, 268, 292, 304, 322, 340, 358, 384],
  maxRowsPerPage: 9,
  targetBehavior: { topY: 166, x: 295 },
  notes: { topY: 462, x: 110 },
};

const MAX_TALLY = 50;

export async function fillFrequencyForm(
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
    "frequency.pdf",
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
  const aggregatedNotes: string[] = [];

  const allPages = pdf.getPages();
  for (let p = 0; p < pageCount; p++) {
    const page = allPages[p]!;
    draw(page, header, GEOMETRY.targetBehavior.topY, GEOMETRY.targetBehavior.x, 10);

    for (let r = 0; r < GEOMETRY.maxRowsPerPage; r++) {
      const idx = p * GEOMETRY.maxRowsPerPage + r;
      const row = rows[idx];
      if (!row) break;
      const y = GEOMETRY.rowTopYs[r]!;
      draw(page, row.date, y, GEOMETRY.cols.Date, 8);
      draw(page, row.time, y, GEOMETRY.cols.Time, 8);
      draw(page, row.setting, y, GEOMETRY.cols.Setting, 9);
      draw(page, row.minutes, y, GEOMETRY.cols.Length, 9);
      draw(page, row.tally, y, GEOMETRY.cols.Tally, 9);
      draw(page, row.total, y, GEOMETRY.cols.Total, 10, { bold: true });
      if (row.notes) aggregatedNotes.push(`${row.date}: ${row.notes}`);
    }
  }

  if (aggregatedNotes.length > 0) {
    const lastPage = allPages[allPages.length - 1]!;
    let topY = GEOMETRY.notes.topY;
    for (const line of aggregatedNotes) {
      if (topY > 720) break;
      draw(lastPage, line, topY, GEOMETRY.notes.x, 9);
      topY += 12;
    }
  }

  return pdf.save();
}

type FrequencyRow = {
  date: string;
  time: string;
  setting: string | null;
  minutes: string | null;
  tally: string | null;
  total: string;
  notes: string | null;
};

function projectResult(result: AssessmentResult, instanceId: string): FrequencyRow {
  const v = (result.values[instanceId] ?? {}) as Record<string, unknown>;
  const count = Math.max(0, Math.floor(Number(v.count ?? 0)));
  const minutes = Number(v.observationMinutes ?? 0);
  const d = new Date(result.capturedAt);
  return {
    date: formatShortDate(d),
    time: fmtIsoTime(d),
    setting: (v.setting as string | undefined) ?? null,
    minutes: minutes > 0 ? String(minutes) : null,
    tally: count > 0 ? "|".repeat(Math.min(MAX_TALLY, count)) : null,
    total: String(count),
    notes: (v.notes as string | undefined) ?? null,
  };
}

function formatShortDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${mm}/${dd}/${yy}`;
}

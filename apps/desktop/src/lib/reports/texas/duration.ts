/**
 * Engine A — Texas SPED Support Duration Recording form.
 *
 * Fills `public/forms/texas/duration.pdf` with one row per captured
 * session for goals whose primary widget is "duration". The widget's
 * value JSON records `episodes: { startedAt, endedAt }[]`; we write
 * the first pair into Start/End cells and the summed total minutes.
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
    Date: 79,
    Setting: 148,
    StartTime: 268,
    EndTime: 304,
    TotalMinutes: 346,
    Notes: 396,
  },
  firstRowTopY: 244,
  rowStride: 16,
  maxRowsPerPage: 18,
  targetBehavior: { topY: 178.5, x: 295 },
};

export async function fillDurationForm(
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
    "duration.pdf",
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

  const allPages = pdf.getPages();
  for (let p = 0; p < pageCount; p++) {
    const page = allPages[p]!;
    draw(page, header, GEOMETRY.targetBehavior.topY, GEOMETRY.targetBehavior.x, 10);

    for (let r = 0; r < GEOMETRY.maxRowsPerPage; r++) {
      const idx = p * GEOMETRY.maxRowsPerPage + r;
      const row = rows[idx];
      if (!row) break;
      const y = GEOMETRY.firstRowTopY + r * GEOMETRY.rowStride;
      draw(page, row.date, y, GEOMETRY.cols.Date, 9);
      draw(page, row.setting, y, GEOMETRY.cols.Setting, 9);
      draw(page, row.startTime, y, GEOMETRY.cols.StartTime, 9);
      draw(page, row.endTime, y, GEOMETRY.cols.EndTime, 9);
      draw(page, row.totalMinutes, y, GEOMETRY.cols.TotalMinutes, 10, { bold: true });
      draw(page, row.notes, y, GEOMETRY.cols.Notes, 9);
    }
  }

  return pdf.save();
}

type DurationRow = {
  date: string;
  setting: string | null;
  startTime: string | null;
  endTime: string | null;
  totalMinutes: string | null;
  notes: string | null;
};

function projectResult(result: AssessmentResult, instanceId: string): DurationRow {
  const v = (result.values[instanceId] ?? {}) as Record<string, unknown>;
  const episodes = (v.episodes ?? []) as Array<{
    startedAt?: string;
    endedAt?: string;
  }>;
  const totalSec = episodes.reduce((sum, e) => {
    const a = e.startedAt ? Date.parse(e.startedAt) : NaN;
    const b = e.endedAt ? Date.parse(e.endedAt) : NaN;
    if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return sum;
    return sum + (b - a) / 1000;
  }, 0);
  const first = episodes[0];
  const last = episodes.at(-1);
  return {
    date: formatDate(new Date(result.capturedAt)),
    setting: (v.setting as string | undefined) ?? null,
    startTime: first?.startedAt ? formatTime(first.startedAt) : null,
    endTime: last?.endedAt ? formatTime(last.endedAt) : null,
    totalMinutes: totalSec > 0 ? (totalSec / 60).toFixed(1) : null,
    notes: (v.notes as string | undefined) ?? null,
  };
}

function formatDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

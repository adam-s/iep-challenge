/**
 * Engine A — Texas SPED Support Trial-by-Trial Recording form.
 *
 * Fills `public/forms/texas/trial-by-trial.pdf` with one block per
 * captured session for goals whose primary widget is "trial-by-trial".
 * The form has 4 repeating blocks per page (Date + 10-trial grid +
 * % or ratio + Notes). Each block stride is ~133.77pt.
 *
 * Geometry lifted verbatim from the iep-assessment prototype's
 * calibrated coords.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { PDF } from "@libpdf/core";
import type { AssessmentResult, Goal } from "@/lib/db/queries";
import type { TemplateItem } from "@iep/widgets";
import { draw } from "./_helpers";

const GEOMETRY = {
  // Trial-cell x-centers across the 10-column grid.
  trialColumnsX: [143, 178, 212, 246, 280, 314, 348, 383, 417, 451],
  ratioColumnX: 510,
  blocksPerPage: 4,
  blockStride: 133.77,
  // Block 1's anchors (top-y for date / response row / notes label).
  block1: { dateTopY: 193.33, responseTopY: 234.83, notesTopY: 264.08 },
  // Goal/Target Behavior text at the top of every page.
  goal: { topY: 167.8, x: 102 },
};

export async function fillTrialByTrialForm(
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
    "trial-by-trial.pdf",
  );
  const bytes = await fs.readFile(tplPath);
  const pdf = await PDF.load(new Uint8Array(bytes));

  const primary = templateItems[0];
  const rows = primary
    ? results.map((r) => projectResult(r, primary.instanceId))
    : [];

  const pageCount = Math.max(1, Math.ceil(rows.length / GEOMETRY.blocksPerPage));
  if (pageCount > 1) {
    const extras = Array.from({ length: pageCount - 1 }, () => 0);
    await pdf.copyPagesFrom(pdf, extras);
  }

  const headerText = `${studentDisplay} · ${goal.nickname?.trim() || goal.name.slice(0, 100)}`;

  const allPages = pdf.getPages();
  for (let p = 0; p < pageCount; p++) {
    const page = allPages[p]!;
    draw(page, headerText, GEOMETRY.goal.topY, GEOMETRY.goal.x, 11);

    for (let b = 0; b < GEOMETRY.blocksPerPage; b++) {
      const rowIdx = p * GEOMETRY.blocksPerPage + b;
      const row = rows[rowIdx];
      if (!row) continue;
      const yOffset = GEOMETRY.blockStride * b;

      // Date at the top of the block.
      draw(page, row.date, GEOMETRY.block1.dateTopY + yOffset, 102, 11);

      // Per-trial response + (optional) support code in the 10-cell grid.
      for (let i = 0; i < row.trials.length && i < GEOMETRY.trialColumnsX.length; i++) {
        const t = row.trials[i]!;
        const cx = GEOMETRY.trialColumnsX[i]!;
        draw(page, t.response, GEOMETRY.block1.responseTopY + yOffset, cx, 11, {
          bold: true,
          align: "center",
        });
        if (t.supportCode) {
          draw(page, t.supportCode, GEOMETRY.block1.responseTopY + yOffset + 12, cx, 8, {
            align: "center",
          });
        }
      }

      // % (or ratio) cell at the right of the response row.
      if (row.ratio) {
        draw(
          page,
          row.ratio,
          GEOMETRY.block1.responseTopY + yOffset,
          GEOMETRY.ratioColumnX,
          10,
          { align: "center" },
        );
      }

      // Notes (drawn ~12pt below the Notes label so text lands inside
      // the box rather than on top of the label).
      if (row.notes) {
        draw(
          page,
          row.notes,
          GEOMETRY.block1.notesTopY + yOffset + 12,
          110,
          9,
        );
      }
    }
  }

  return pdf.save();
}

type TrialCell = {
  response: "+" | "−" | "NR";
  supportCode: "I" | "V" | "G" | "M" | "P" | null;
};

type TrialRow = {
  date: string;
  trials: TrialCell[];
  ratio: string | null;
  notes: string | null;
};

function projectResult(result: AssessmentResult, instanceId: string): TrialRow {
  const v = (result.values[instanceId] ?? {}) as Record<string, unknown>;
  const raw = (v.trials ?? []) as Array<{ response?: string; promptLevel?: string }>;
  const trials: TrialCell[] = raw.map((t) => ({
    response:
      t.response === "+" ? "+" : t.response === "-" ? "−" : "NR",
    supportCode: t.promptLevel ? promptCode(t.promptLevel) : null,
  }));
  const correct = trials.filter((t) => t.response === "+").length;
  const total = trials.length;
  const ratio =
    total > 0
      ? `${correct}/${total} (${Math.round((correct / total) * 100)}%)`
      : null;
  return {
    date: formatDate(new Date(result.capturedAt)),
    trials,
    ratio,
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

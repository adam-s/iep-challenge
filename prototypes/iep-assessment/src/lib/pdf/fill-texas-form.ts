// Fill official Texas SPED Support data-collection PDF templates with
// captured interaction data. Templates live at public/forms/texas/*.pdf and
// are downloaded verbatim from spedsupport.tea.texas.gov (Feb 2025 / Dec 2024
// path stamps — see src/lib/texas-export.ts for citation URLs).
//
// Each template has bespoke geometry (Trial-by-Trial = 4 repeating blocks,
// Frequency = multi-row table, Interval = embedded 10-cell grid, ABC =
// landscape 5-column table, Task Analysis = 2-column table). Rather than a
// generic coord-table interpreter, one filler per template keeps the layout
// math next to the form it describes — easier to calibrate, easier to read.
//
// Coords were measured with `pdftotext -bbox-layout` against the published
// PDFs; pdftotext uses top-down y (origin top-left), pdf-lib uses bottom-up
// y (origin bottom-left). The helper `topYToBaseline(pageHeight, topY,
// fontSize)` does the conversion at draw time so coord literals below stay
// readable as "y measured from top of page".

import { promises as fs } from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFPage, type PDFFont } from "pdf-lib";
import type { TexasExportRow } from "@/lib/texas-export";
import type { MeasurementType } from "@/lib/measurement";

export type TemplateKey =
  | "trial-by-trial"
  | "frequency"
  | "duration"
  | "interval"
  | "task-analysis"
  | "abc";

export type FillHeader = {
  studentDisplay?: string;
  providerDisplay?: string;
  providerLabel?: string;
  goalStatement?: string;
  targetBehavior?: string;
};

export type FillOptions = {
  template: TemplateKey;
  header?: FillHeader;
  rows: TexasExportRow[];
  // Optional companion ABC sheet appended for behavior-domain rows that have
  // abc metadata. The caller decides; the engine just appends.
  appendAbcRows?: TexasExportRow[];
  appendAbcHeader?: FillHeader;
};

export function templateForMeasurementType(t: MeasurementType): TemplateKey {
  switch (t) {
    case "trial":
    case "percent":
      return "trial-by-trial";
    case "frequency":
    case "rate":
      return "frequency";
    case "duration":
      return "duration";
    case "interval":
      return "interval";
    case "rubric":
      return "task-analysis";
  }
}

const templateCache = new Map<TemplateKey, Uint8Array>();

async function loadTemplate(key: TemplateKey): Promise<Uint8Array> {
  const cached = templateCache.get(key);
  if (cached) return cached;
  const filePath = path.join(
    process.cwd(),
    "public",
    "forms",
    "texas",
    `${key}.pdf`,
  );
  const bytes = await fs.readFile(filePath);
  const arr = new Uint8Array(bytes);
  templateCache.set(key, arr);
  return arr;
}

export async function fillTexasForm(opts: FillOptions): Promise<Uint8Array> {
  const templateBytes = await loadTemplate(opts.template);
  const pdfDoc = await PDFDocument.load(templateBytes);
  const helv = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helvBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  switch (opts.template) {
    case "trial-by-trial":
      await fillTrialByTrial(pdfDoc, helv, helvBold, opts.rows, opts.header);
      break;
    case "frequency":
      await fillFrequency(pdfDoc, helv, helvBold, opts.rows, opts.header);
      break;
    case "duration":
      await fillDuration(pdfDoc, helv, helvBold, opts.rows, opts.header);
      break;
    case "interval":
      await fillInterval(pdfDoc, helv, helvBold, opts.rows, opts.header);
      break;
    case "task-analysis":
      await fillTaskAnalysis(pdfDoc, helv, helvBold, opts.rows, opts.header);
      break;
    case "abc":
      await fillAbc(pdfDoc, helv, helvBold, opts.rows, opts.header);
      break;
  }

  // Append companion ABC sheet if requested (behavior-domain rows with abc).
  if (opts.appendAbcRows && opts.appendAbcRows.length > 0) {
    const abcBytes = await loadTemplate("abc");
    const abcDoc = await PDFDocument.load(abcBytes);
    await fillAbc(
      abcDoc,
      await abcDoc.embedFont(StandardFonts.Helvetica),
      await abcDoc.embedFont(StandardFonts.HelveticaBold),
      opts.appendAbcRows,
      opts.appendAbcHeader ?? opts.header,
    );
    const abcPages = await pdfDoc.copyPages(abcDoc, abcDoc.getPageIndices());
    for (const page of abcPages) pdfDoc.addPage(page);
  }

  return pdfDoc.save();
}

// Convert pdftotext "top y" (origin top-left) to pdf-lib baseline y
// (origin bottom-left). 0.78 is the empirical baseline fraction of font cap
// height for Helvetica — gets us within 1pt of perfect; calibration loop
// nudges from there.
function topYToBaseline(pageHeight: number, topY: number, fontSize: number) {
  return pageHeight - topY - fontSize * 0.78;
}

// Standard Helvetica is WinAnsi-only — Unicode glyphs the Texas exporter
// emits ("−" U+2212, "✓" U+2713, smart quotes, em-dash) crash the encoder.
// Map them down to ASCII near-equivalents. A future "use a TTF" upgrade
// would let us drop this — for now WinAnsi keeps the bundle tiny.
function toWinAnsi(s: string): string {
  return s
    .replace(/−/g, "-") // minus → hyphen-minus
    .replace(/✓/g, "X") // checkmark → X
    .replace(/[‘’]/g, "'") // smart single → '
    .replace(/[“”]/g, '"') // smart double → "
    .replace(/[–—]/g, "-") // en/em dash → -
    .replace(/…/g, "...") // ellipsis → ...
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "?"); // anything else
}

function drawText(
  page: PDFPage,
  font: PDFFont,
  text: string,
  topY: number,
  x: number,
  fontSize: number,
  opts: { maxWidth?: number; align?: "left" | "center" | "right" } = {},
) {
  if (text == null || text === "") return;
  const safe = toWinAnsi(String(text));
  const pageHeight = page.getHeight();
  const baselineY = topYToBaseline(pageHeight, topY, fontSize);
  const display = truncateToWidth(safe, font, fontSize, opts.maxWidth);
  const w = font.widthOfTextAtSize(display, fontSize);
  let drawX = x;
  if (opts.align === "center") drawX = x - w / 2;
  else if (opts.align === "right") drawX = x - w;
  page.drawText(display, {
    x: drawX,
    y: baselineY,
    size: fontSize,
    font,
    color: rgb(0.05, 0.05, 0.2),
  });
}

function truncateToWidth(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth?: number,
): string {
  if (!maxWidth) return text;
  if (font.widthOfTextAtSize(text, fontSize) <= maxWidth) return text;
  const ellipsis = "…";
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    const candidate = text.slice(0, mid) + ellipsis;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return text.slice(0, lo) + ellipsis;
}

function formatDate(value: unknown): string {
  if (!value) return "";
  const s = String(value);
  // ISO timestamp → MM/DD/YYYY for the form blanks (used by templates with
  // a wide Date column: Trial-by-Trial, Duration).
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
}

// Compact MM/DD/YY for templates with a narrow Date column (Frequency,
// Interval, ABC). The full year still lives in the school-year context;
// this format is what teachers use by hand on these printed forms.
function formatShortDate(value: unknown): string {
  if (!value) return "";
  const s = String(value);
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${mm}/${dd}/${yy}`;
}

function formatTime(value: unknown): string {
  if (!value) return "";
  const s = String(value);
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function fieldStr(row: TexasExportRow, key: string): string {
  const v = row.fields[key];
  if (v == null) return "";
  return String(v);
}

// ─────────────────────────────────────────────────────────────────────────────
// Trial-by-Trial: portrait Letter, 4 repeating blocks per page.
// Block stride = 133.77pt; per-block layout (top y values from pdftotext):
//   Block 1: Date=193.33, TrialHeader=220.83, Response=234.83, Notes=264.08
//   Each subsequent block adds blockStride.
// Trial cell columns (centers, page-x): 143, 178, 212, 246, 280, 314, 348, 383, 417, 451
// % (or ratio) cell center: ~510
// Goal blank above blocks: x=102, y=167.8
// Page height = 792.
// ─────────────────────────────────────────────────────────────────────────────
async function fillTrialByTrial(
  pdfDoc: PDFDocument,
  helv: PDFFont,
  helvBold: PDFFont,
  rows: TexasExportRow[],
  header?: FillHeader,
) {
  const trialColumnsX = [143, 178, 212, 246, 280, 314, 348, 383, 417, 451];
  const ratioColumnX = 510;
  const blocksPerPage = 4;
  const blockStride = 133.77;
  const block1 = { dateY: 193.33, responseY: 234.83, notesY: 264.08 };

  // Goal goes once at top of first page, drawn from header or first row's Goal field
  const goalText =
    header?.goalStatement || fieldStr(rows[0] ?? { template: "", fields: {}, detail: [] }, "Goal");

  const pageCount = Math.max(1, Math.ceil(rows.length / blocksPerPage));
  const baseTemplatePage = pdfDoc.getPage(0);

  // Add additional template pages if needed.
  for (let p = 1; p < pageCount; p++) {
    const [extra] = await pdfDoc.copyPages(pdfDoc, [0]);
    pdfDoc.addPage(extra);
  }

  for (let p = 0; p < pageCount; p++) {
    const page = p === 0 ? baseTemplatePage : pdfDoc.getPage(p);
    drawText(page, helv, goalText, 167.8, 102, 11, { maxWidth: 435 });

    for (let b = 0; b < blocksPerPage; b++) {
      const rowIdx = p * blocksPerPage + b;
      const row = rows[rowIdx];
      if (!row) continue;
      const yOffset = blockStride * b;

      const dateText = formatDate(row.fields["Date"]);
      drawText(page, helv, dateText, block1.dateY + yOffset, 102, 11);

      // Trial responses: row.detail = [{Trial, Response, Support Code?}, ...]
      for (const cell of row.detail) {
        const idx = Number(cell["Trial"]) - 1;
        if (idx < 0 || idx >= trialColumnsX.length) continue;
        const mark = String(cell["Response"] ?? "");
        drawText(page, helvBold, mark, block1.responseY + yOffset, trialColumnsX[idx], 11, { align: "center" });
      }

      // % (or ratio)
      const ratio = fieldStr(row, "% (or ratio)");
      if (ratio) {
        drawText(page, helv, ratio, block1.responseY + yOffset, ratioColumnX, 10, { align: "center", maxWidth: 50 });
      }

      // Notes (drawn 12pt below the "Notes" label so it lands inside the box,
      // not on top of the label).
      const notes = fieldStr(row, "Notes");
      if (notes) {
        drawText(page, helv, notes, block1.notesY + yOffset + 12, 110, 9, { maxWidth: 425 });
      }
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Frequency: portrait Letter. Single row table, header y=195.45 / 208.20.
// Columns (x of header text):
//   Date=79, Time=112, Setting/Activity=159, Length of Observation=225,
//   Tally=365, Total=495
// Target Behavior blank: y=166, x=275 (after "Target Behavior (...)" label)
// Notes: y=445, x=110
// First data row sits at y≈250; row stride ≈ 18pt (we'll iterate up to ~10 rows).
// ─────────────────────────────────────────────────────────────────────────────
async function fillFrequency(
  pdfDoc: PDFDocument,
  helv: PDFFont,
  helvBold: PDFFont,
  rows: TexasExportRow[],
  header?: FillHeader,
) {
  const cols = {
    Date: 79,
    Time: 112,
    "Setting/Activity": 159,
    Length: 225,
    Tally: 320,
    Total: 495,
  };
  const firstRowY = 232;
  const rowStride = 18;
  const maxRowsPerPage = 9;

  const targetBehavior =
    header?.targetBehavior || header?.goalStatement || "";

  const pageCount = Math.max(1, Math.ceil(rows.length / maxRowsPerPage));
  const basePage = pdfDoc.getPage(0);
  for (let p = 1; p < pageCount; p++) {
    const [extra] = await pdfDoc.copyPages(pdfDoc, [0]);
    pdfDoc.addPage(extra);
  }
  const aggregatedNotes: string[] = [];

  for (let p = 0; p < pageCount; p++) {
    const page = p === 0 ? basePage : pdfDoc.getPage(p);
    drawText(page, helv, targetBehavior, 166, 295, 10, { maxWidth: 260 });

    for (let r = 0; r < maxRowsPerPage; r++) {
      const idx = p * maxRowsPerPage + r;
      const row = rows[idx];
      if (!row) break;
      const y = firstRowY + r * rowStride;
      // Date column on this template is only ~34pt wide before the Time
      // column starts; full MM/DD/YYYY at 9pt overflows into Time. Use
      // MM/DD/YY at 8pt so both columns stay legible.
      drawText(page, helv, formatShortDate(row.fields["Date"]), y, cols.Date, 8);
      drawText(page, helv, fieldStr(row, "Time"), y, cols.Time, 8);
      drawText(page, helv, fieldStr(row, "Setting/Activity"), y, cols["Setting/Activity"], 9, { maxWidth: 60 });
      drawText(page, helv, fieldStr(row, "Length of Observation"), y, cols.Length, 9, { maxWidth: 35 });
      drawText(page, helv, fieldStr(row, "Tally"), y, cols.Tally, 9, { maxWidth: 130 });
      drawText(page, helvBold, fieldStr(row, "Total"), y, cols.Total, 10);
      const n = fieldStr(row, "Notes");
      if (n) aggregatedNotes.push(`${formatShortDate(row.fields["Date"])}: ${n}`);
    }
  }

  // Notes pile-up at the bottom of page 1 (single Notes block on the form).
  if (aggregatedNotes.length > 0) {
    const lastPage = pdfDoc.getPage(pdfDoc.getPageCount() - 1);
    let y = 462;
    for (const line of aggregatedNotes) {
      if (y > 720) break;
      drawText(lastPage, helv, line, y, 110, 9, { maxWidth: 425 });
      y += 12;
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Duration: portrait Letter. Single row table, header y=206.08 / 219.33.
// Columns (x of header text):
//   Date=79, Setting/Activity=148, Start Time=268, End Time=304,
//   Total Minutes=346, Notes=448
// Target Behavior blank: y=178.5, x=275
// First data row sits at y≈260; row stride ≈ 18pt.
// ─────────────────────────────────────────────────────────────────────────────
async function fillDuration(
  pdfDoc: PDFDocument,
  helv: PDFFont,
  helvBold: PDFFont,
  rows: TexasExportRow[],
  header?: FillHeader,
) {
  const cols = {
    Date: 79,
    "Setting/Activity": 148,
    "Start Time": 268,
    "End Time": 304,
    "Total Minutes": 346,
    Notes: 396,
  };
  const firstRowY = 244;
  const rowStride = 16;
  const maxRowsPerPage = 18;

  const targetBehavior = header?.targetBehavior || header?.goalStatement || "";

  const pageCount = Math.max(1, Math.ceil(rows.length / maxRowsPerPage));
  const basePage = pdfDoc.getPage(0);
  for (let p = 1; p < pageCount; p++) {
    const [extra] = await pdfDoc.copyPages(pdfDoc, [0]);
    pdfDoc.addPage(extra);
  }

  for (let p = 0; p < pageCount; p++) {
    const page = p === 0 ? basePage : pdfDoc.getPage(p);
    drawText(page, helv, targetBehavior, 178.5, 295, 10, { maxWidth: 260 });

    for (let r = 0; r < maxRowsPerPage; r++) {
      const idx = p * maxRowsPerPage + r;
      const row = rows[idx];
      if (!row) break;
      const y = firstRowY + r * rowStride;
      // For duration, the form expects multiple start/end pairs. If detail
      // rows exist, write the first pair on the headline row; secondary
      // pairs go on subsequent rows.
      const detailPairs = row.detail.length > 0 ? row.detail : [{ "Start Time": null, "End Time": null }];
      const firstPair = detailPairs[0];
      drawText(page, helv, formatDate(row.fields["Date"]), y, cols.Date, 9);
      drawText(page, helv, fieldStr(row, "Setting/Activity"), y, cols["Setting/Activity"], 9, { maxWidth: 110 });
      drawText(page, helv, formatTime(firstPair["Start Time"]), y, cols["Start Time"], 9, { maxWidth: 32 });
      drawText(page, helv, formatTime(firstPair["End Time"]), y, cols["End Time"], 9, { maxWidth: 32 });
      drawText(page, helvBold, fieldStr(row, "Total Minutes"), y, cols["Total Minutes"], 10, { maxWidth: 40 });
      drawText(page, helv, fieldStr(row, "Notes"), y, cols.Notes, 9, { maxWidth: 175 });
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Interval: portrait Letter. Single-row table with embedded 10-cell grid.
// Header y=431.9 / 443.9. Columns:
//   Date=80, Setting/Activity=130, Length=196, Interval Duration=263,
//   cells x: 320, 340, 361, 382, 403, 424, 446, 467, 488, 509 (interval 1..10),
//   Total=530.
// Target Behavior blank: y=404, x=290.
// First data row y≈465; row stride ≈ 22pt.
// Method (MTS/WI/PI) selected at top — drawn near y=180 above the matching label.
// ─────────────────────────────────────────────────────────────────────────────
async function fillInterval(
  pdfDoc: PDFDocument,
  helv: PDFFont,
  helvBold: PDFFont,
  rows: TexasExportRow[],
  header?: FillHeader,
) {
  const cols = {
    Date: 80,
    "Setting/Activity": 130,
    Length: 196,
    "Interval Duration": 263,
    cells: [320, 340, 361, 382, 403, 424, 446, 467, 488, 509],
    Total: 530,
  };
  const firstRowY = 465;
  const rowStride = 22;
  const maxRowsPerPage = 8;

  const targetBehavior = header?.targetBehavior || header?.goalStatement || "";

  const pageCount = Math.max(1, Math.ceil(rows.length / maxRowsPerPage));
  const basePage = pdfDoc.getPage(0);
  for (let p = 1; p < pageCount; p++) {
    const [extra] = await pdfDoc.copyPages(pdfDoc, [0]);
    pdfDoc.addPage(extra);
  }

  // Selected interval method on page 1 only — derived from first row's Method
  // field. The form's three colored cards each have a checkbox at small,
  // bespoke coords; rather than try to land an X inside one of them (brittle
  // across viewers), we annotate the method choice next to the Target
  // Behavior line and bold it.
  const methodRaw = rows.find((r) => r.fields["Method"])?.fields["Method"];
  const methodLabel: Record<string, string> = {
    MTS: "Momentary Time Sampling (MTS)",
    WI: "Whole Interval Recording (WI)",
    PI: "Partial Interval Recording (PI)",
  };
  const method =
    typeof methodRaw === "string" && methodLabel[methodRaw] ? methodRaw : null;

  for (let p = 0; p < pageCount; p++) {
    const page = p === 0 ? basePage : pdfDoc.getPage(p);
    drawText(page, helv, targetBehavior, 404, 305, 10, { maxWidth: 250 });
    if (p === 0 && method) {
      drawText(
        page,
        helvBold,
        `Selected method: ${methodLabel[method]}`,
        378,
        305,
        9,
        { maxWidth: 250 },
      );
    }

    for (let r = 0; r < maxRowsPerPage; r++) {
      const idx = p * maxRowsPerPage + r;
      const row = rows[idx];
      if (!row) break;
      const y = firstRowY + r * rowStride;
      // Narrow Date column on this template too — short date keeps it
      // from spilling into Setting/Activity.
      drawText(page, helv, formatShortDate(row.fields["Date"]), y, cols.Date, 8);
      drawText(page, helv, fieldStr(row, "Setting/Activity"), y, cols["Setting/Activity"], 9, { maxWidth: 60 });
      drawText(page, helv, fieldStr(row, "Length of Observation"), y, cols.Length, 9, { maxWidth: 60 });
      drawText(page, helv, fieldStr(row, "Interval Duration"), y, cols["Interval Duration"], 9, { maxWidth: 50 });
      for (const cell of row.detail) {
        const idx2 = Number(cell["Interval"]) - 1;
        if (idx2 < 0 || idx2 >= cols.cells.length) continue;
        const mark = String(cell["Mark"] ?? "");
        drawText(page, helvBold, mark, y, cols.cells[idx2], 10, { align: "center" });
      }
      drawText(page, helvBold, fieldStr(row, "Total"), y, cols.Total, 10);
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Task Analysis: portrait Letter, generated from clean HTML template
// (scripts/build-task-analysis-template.mjs writes public/forms/texas/
// task-analysis.pdf). Layout: title at top, intro paragraph, Goal blank
// (y=134), Date blank (y=148, x=95) + Rubric level blank (y=148, x=259),
// then a 10-row 2-column table (Steps | Support Code) starting at y≈210
// with ~31pt row stride. Notes label at y=521.
// One captured rubric/task-analysis session = one set of up to 10 steps.
// ─────────────────────────────────────────────────────────────────────────────
async function fillTaskAnalysis(
  pdfDoc: PDFDocument,
  helv: PDFFont,
  helvBold: PDFFont,
  rows: TexasExportRow[],
  header?: FillHeader,
) {
  const cols = { Steps: 80, "Support Code": 470 };
  const firstRowY = 215;
  const rowStride = 31;
  const maxRowsPerPage = 10;
  const basePage = pdfDoc.getPage(0);

  const row0 = rows[0];
  if (!row0) return;

  drawText(
    basePage,
    helv,
    header?.goalStatement || fieldStr(row0, "Goal"),
    134,
    100,
    10,
    { maxWidth: 460 },
  );
  drawText(basePage, helv, formatDate(row0.fields["Date"]), 148, 100, 10, { maxWidth: 70 });
  drawText(basePage, helvBold, fieldStr(row0, "Rubric level"), 148, 230, 11, { maxWidth: 30 });

  const steps = row0.detail.slice(0, maxRowsPerPage);
  for (let i = 0; i < steps.length; i++) {
    const y = firstRowY + i * rowStride;
    const stepName = String(steps[i]["Steps"] ?? "");
    const support = String(steps[i]["Support Code"] ?? "");
    drawText(basePage, helv, stepName, y, cols.Steps, 10, { maxWidth: 320 });
    drawText(basePage, helvBold, support, y, cols["Support Code"], 11, { align: "center" });
  }

  const notes = fieldStr(row0, "Notes");
  if (notes) drawText(basePage, helv, notes, 538, 80, 10, { maxWidth: 480 });
}

// ─────────────────────────────────────────────────────────────────────────────
// ABC: LANDSCAPE Letter (792 wide × 612 tall). 6-column table:
//   Date/Time=85, Setting=186, Antecedent=290, Behavior=410, Consequence=515, Effect=646
// Header y=191.45 (top of table header band).
// First data row y≈245; row stride ≈ 22pt.
// ─────────────────────────────────────────────────────────────────────────────
// ABC sheet has no header section in the published TEA template — the
// five-column table starts directly under the page title. Filler signature
// matches the others (rows + optional header) but ignores the header.
async function fillAbc(
  pdfDoc: PDFDocument,
  helv: PDFFont,
  _helvBold: PDFFont,
  rows: TexasExportRow[],
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _header?: FillHeader,
) {
  const cols = {
    "Date/Time": 85,
    Setting: 186,
    Antecedent: 290,
    Behavior: 410,
    Consequence: 515,
    Effect: 646,
  };
  const firstRowY = 247;
  const rowStride = 22;
  const maxRowsPerPage = 11;

  const pageCount = Math.max(1, Math.ceil(rows.length / maxRowsPerPage));
  const basePage = pdfDoc.getPage(0);
  for (let p = 1; p < pageCount; p++) {
    const [extra] = await pdfDoc.copyPages(pdfDoc, [0]);
    pdfDoc.addPage(extra);
  }

  for (let p = 0; p < pageCount; p++) {
    const page = p === 0 ? basePage : pdfDoc.getPage(p);
    for (let r = 0; r < maxRowsPerPage; r++) {
      const idx = p * maxRowsPerPage + r;
      const row = rows[idx];
      if (!row) break;
      const y = firstRowY + r * rowStride;
      drawText(page, helv, formatShortDate(row.fields["Date/Time"]), y, cols["Date/Time"], 9, { maxWidth: 95 });
      drawText(page, helv, fieldStr(row, "Setting"), y, cols.Setting, 9, { maxWidth: 95 });
      drawText(page, helv, fieldStr(row, "Antecedent"), y, cols.Antecedent, 9, { maxWidth: 115 });
      drawText(page, helv, fieldStr(row, "Behavior"), y, cols.Behavior, 9, { maxWidth: 95 });
      drawText(page, helv, fieldStr(row, "Consequence"), y, cols.Consequence, 9, { maxWidth: 125 });
      drawText(page, helv, fieldStr(row, "Effect"), y, cols.Effect, 9, { maxWidth: 130 });
    }
  }
}

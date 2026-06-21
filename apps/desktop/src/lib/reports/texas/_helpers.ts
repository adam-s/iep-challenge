/**
 * Shared primitives for the per-template Texas form fillers.
 *
 * Every TEA filler under this directory uses the same three primitives:
 *   - WinAnsi sanitization (Helvetica can't encode smart quotes / em-dashes)
 *   - Top-down → baseline y conversion (pdftotext measures coords from
 *     top-left; libpdf draws from bottom-left, offset by font baseline)
 *   - A `draw` helper that combines both + sets the standard ink color
 */
import { rgb, StandardFonts } from "@libpdf/core";
import type { PDFPage } from "@libpdf/core";

export const INK = rgb(0.05, 0.05, 0.2);

export function toWinAnsi(s: string): string {
  return s
    .replace(/−/g, "-")
    .replace(/✓/g, "X")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "?");
}

// 0.78 = empirical baseline fraction of Helvetica cap height — within
// 1pt of perfect; calibration nudges from there.
export function topYToBaseline(
  pageHeight: number,
  topY: number,
  size: number,
): number {
  return pageHeight - topY - size * 0.78;
}

export type DrawOpts = {
  bold?: boolean;
  align?: "left" | "center" | "right";
  approxCharWidth?: number; // when align !== "left", to estimate text width
};

export function draw(
  page: PDFPage,
  text: string | number | null | undefined,
  topY: number,
  x: number,
  size: number,
  opts: DrawOpts = {},
): void {
  if (text == null || text === "") return;
  const safe = toWinAnsi(String(text));
  const pageHeight = page.height;
  const y = topYToBaseline(pageHeight, topY, size);
  let drawX = x;
  if (opts.align && opts.align !== "left") {
    // Helvetica @ 10pt ≈ 5pt per char; libpdf doesn't expose a public
    // text-width helper for standard fonts at draw time, so we approximate.
    const w = safe.length * (opts.approxCharWidth ?? size * 0.5);
    if (opts.align === "center") drawX = x - w / 2;
    else if (opts.align === "right") drawX = x - w;
  }
  page.drawText(safe, {
    x: drawX,
    y,
    size,
    font: opts.bold ? StandardFonts.HelveticaBold : StandardFonts.Helvetica,
    color: INK,
  });
}

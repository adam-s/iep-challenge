import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Minimal-viable parser of docs/case-management-research/enforcement-map.md.
// Each table row produces one Regulation entry that the /regulations
// surface can render. The markdown is the source of truth; this is a
// thin extractor, not a model.
//
// Future iterations can join in the per-OBL canonical text from
// obligations.md (the verbatim §-citations), but the index alone is
// already a real "where the law lives" lookup.

export type EnforcementStatus = "enforced" | "partial" | "missing" | "deferred";

export interface Regulation {
  /** OBL-XXX code. */
  code: string;
  /** Anchor inside obligations.md, e.g. `obl-001-initial-fie-...`. */
  anchor: string;
  /** Plain-English title. */
  title: string;
  /** § citation string (raw markdown — may contain multiple cites). */
  citation: string;
  status: EnforcementStatus;
  /** Free-text gating/mechanism column. */
  mechanism: string;
  /** Free-text "code paths" cell (raw markdown). */
  codePaths: string;
  /** Free-text "surface" cell (raw markdown). */
  surface: string;
}

const ROW_RE =
  /^\|\s*\[(OBL-\d{3})\]\(obligations\.md#([^)]+)\)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([✅⚠❌〰])\s*\|\s*([^|]+?)\s*\|\s*([^|]*?)\s*\|\s*([^|]*?)\s*\|/u;

const STATUS_MAP: Record<string, EnforcementStatus> = {
  "✅": "enforced",
  "⚠": "partial",
  "❌": "missing",
  "〰": "deferred",
};

let cache: Regulation[] | null = null;

export function loadRegulations(): Regulation[] {
  if (cache) return cache;
  // The enforcement-map lives in the repo's docs/, not under apps/web.
  // process.cwd() resolves to apps/web at runtime, so walk up two
  // levels to reach the repo root.
  const path = resolve(
    process.cwd(),
    "..",
    "..",
    "docs",
    "case-management-research",
    "enforcement-map.md",
  );
  const raw = readFileSync(path, "utf8");
  const out: Regulation[] = [];
  for (const line of raw.split("\n")) {
    const m = ROW_RE.exec(line);
    if (!m) continue;
    const [, code, anchor, title, citation, statusGlyph, mechanism, codePaths, surface] =
      m;
    out.push({
      code,
      anchor,
      title: title.trim(),
      citation: citation.trim(),
      status: STATUS_MAP[statusGlyph] ?? "deferred",
      mechanism: mechanism.trim(),
      codePaths: codePaths.trim(),
      surface: surface.trim(),
    });
  }
  cache = out;
  return out;
}

export function findRegulation(code: string): Regulation | null {
  const all = loadRegulations();
  return all.find((r) => r.code === code) ?? null;
}

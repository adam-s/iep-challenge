#!/usr/bin/env tsx
/**
 * Parse the OKLch tokens declared in src/app/globals.css and assert that
 * every (fg, surface) pair shipped to users meets WCAG-AA contrast.
 *
 * Run: npx tsx scripts/verify-contrast.ts
 *
 * Fails non-zero when any pair is below the AA floor for its size class.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const cssPath = join(__dirname, "..", "src", "app", "globals.css");

// ── OKLch → sRGB → relative luminance ──────────────────────────────────
function oklchToLinearRgb(L: number, c: number, hDeg: number): [number, number, number] {
  const hRad = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(hRad);
  const b = c * Math.sin(hRad);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const lc = l_ ** 3;
  const mc = m_ ** 3;
  const sc = s_ ** 3;

  const r = +4.0767416621 * lc - 3.3077115913 * mc + 0.2309699292 * sc;
  const g = -1.2684380046 * lc + 2.6097574011 * mc - 0.3413193965 * sc;
  const bl = -0.0041960863 * lc - 0.7034186147 * mc + 1.7076147010 * sc;
  return [r, g, bl];
}

function relLuminance(L: number, c: number, h: number): number {
  const [r, g, b] = oklchToLinearRgb(L, c, h);
  // WCAG luminance uses linear-light coefficients, not gamma-encoded sRGB.
  const lr = Math.max(0, Math.min(1, r));
  const lg = Math.max(0, Math.min(1, g));
  const lb = Math.max(0, Math.min(1, b));
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function contrastRatio(a: { L: number; c: number; h: number }, b: { L: number; c: number; h: number }): number {
  const la = relLuminance(a.L, a.c, a.h);
  const lb = relLuminance(b.L, b.c, b.h);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

// ── Token parsing ──────────────────────────────────────────────────────
const css = readFileSync(cssPath, "utf-8");

type Block = "root" | "dark";
const tokens: Record<Block, Record<string, { L: number; c: number; h: number }>> = {
  root: {},
  dark: {},
};

// Naive block split — sufficient because the file uses `:root { ... }` and `.dark { ... }`.
const rootMatch = css.match(/:root\s*\{([\s\S]*?)\n\}/);
const darkMatch = css.match(/\.dark\s*\{([\s\S]*?)\n\}/);

function harvest(block: string, into: Record<string, { L: number; c: number; h: number }>) {
  const re = /(--[\w-]+):\s*oklch\(([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*[\d.%]+)?\s*\);/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(block))) {
    into[m[1]] = { L: parseFloat(m[2]), c: parseFloat(m[3]), h: parseFloat(m[4]) };
  }
}

if (rootMatch) harvest(rootMatch[1], tokens.root);
if (darkMatch) harvest(darkMatch[1], tokens.dark);

// ── Pairs to verify ────────────────────────────────────────────────────
interface Pair {
  name: string;
  fg: string;
  bg: string;
  level: "AA-body" | "AA-large"; // 4.5 vs 3.0
}

const pairs: Pair[] = [
  // Body text on canvas / surface
  { name: "fg-default on canvas", fg: "--fg-default", bg: "--bg-canvas", level: "AA-body" },
  { name: "fg-default on surface", fg: "--fg-default", bg: "--bg-surface", level: "AA-body" },
  { name: "fg-muted on canvas", fg: "--fg-muted", bg: "--bg-canvas", level: "AA-body" },
  { name: "fg-muted on surface-muted", fg: "--fg-muted", bg: "--bg-surface-muted", level: "AA-body" },
  { name: "fg-subtle on canvas (large only)", fg: "--fg-subtle", bg: "--bg-canvas", level: "AA-large" },

  // Status fg on status surface — chips, pills, IndicatorCard caption strips
  { name: "status-ok-fg on ok-surface", fg: "--status-ok-fg", bg: "--status-ok-surface", level: "AA-body" },
  { name: "status-warning-fg on warning-surface", fg: "--status-warning-fg", bg: "--status-warning-surface", level: "AA-body" },
  { name: "status-overdue-fg on overdue-surface", fg: "--status-overdue-fg", bg: "--status-overdue-surface", level: "AA-body" },
  { name: "status-info-fg on info-surface", fg: "--status-info-fg", bg: "--status-info-surface", level: "AA-body" },

  // Status foreground as readable text on neutral cards / dashboards
  { name: "status-ok-fg on surface", fg: "--status-ok-fg", bg: "--bg-surface", level: "AA-body" },
  { name: "status-warning-fg on surface", fg: "--status-warning-fg", bg: "--bg-surface", level: "AA-body" },
  { name: "status-overdue-fg on surface", fg: "--status-overdue-fg", bg: "--bg-surface", level: "AA-body" },
  { name: "status-info-fg on surface", fg: "--status-info-fg", bg: "--bg-surface", level: "AA-body" },

  // Status solid (icon) on canvas — must hit 3:1 for non-text status indication
  { name: "status-ok-solid on canvas (icon)", fg: "--status-ok-solid", bg: "--bg-canvas", level: "AA-large" },
  { name: "status-warning-solid on canvas (icon)", fg: "--status-warning-solid", bg: "--bg-canvas", level: "AA-large" },
  { name: "status-overdue-solid on canvas (icon)", fg: "--status-overdue-solid", bg: "--bg-canvas", level: "AA-large" },
  { name: "status-info-solid on canvas (icon)", fg: "--status-info-solid", bg: "--bg-canvas", level: "AA-large" },
];

function threshold(level: Pair["level"]): number {
  return level === "AA-body" ? 4.5 : 3.0;
}

let fail = 0;
for (const themeName of ["root", "dark"] as const) {
  const theme = tokens[themeName];
  console.log(`\n${themeName === "root" ? "Light" : "Dark"} theme:`);
  for (const p of pairs) {
    const fg = theme[p.fg];
    const bg = theme[p.bg];
    if (!fg || !bg) {
      console.log(`  ?  ${p.name} — token missing (${!fg ? p.fg : p.bg})`);
      continue;
    }
    const ratio = contrastRatio(fg, bg);
    const needed = threshold(p.level);
    const ok = ratio >= needed;
    if (!ok) fail++;
    const mark = ok ? "✓" : "✗";
    console.log(`  ${mark}  ${p.name.padEnd(50)} ${ratio.toFixed(2)}:1 (need ${needed}:1, ${p.level})`);
  }
}

if (fail > 0) {
  console.error(`\n${fail} contrast failure(s).`);
  process.exit(1);
}
console.log("\nAll pairs pass WCAG-AA at their required level.");

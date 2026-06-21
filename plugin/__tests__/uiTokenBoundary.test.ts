/**
 * UI token boundary — design-system lockdown (iter 80z rewrite).
 *
 * One-way ratchet over three rules:
 *
 *   1. `tracking-[0.NNNem]` inline letter-spacing in className.
 *   2. `text-[NNpx]` inline font-size in className.
 *   3. Inline `style={{ fontSize: "Npx", color: "#hex",
 *      background: "#hex" }}` — literal pixel font sizes or
 *      literal hex colors. `style={{ color: "var(--ui-…)" }}` and
 *      other token-driven inline styles are still allowed.
 *
 * Enforced EVERYWHERE — no `@plugin/ui` pass. The design system
 * has to set the example.
 *
 * Mechanism: per-file offender count snapshot lives at
 * `__tests__/__snapshots__/uiTokenBoundary.baseline.json`. On every
 * run, the test recomputes counts and compares vs the baseline:
 *
 *   - file in baseline, current ≤ baseline → pass
 *   - file in baseline, current > baseline → FAIL (debt grew)
 *   - file not in baseline, any offenders → FAIL (new file introduced debt)
 *   - file in baseline, current < baseline → pass + nudge user to regen
 *
 * Regenerate the baseline (e.g. after cleaning up offenders):
 *   UPDATE_UI_BOUNDARY_BASELINE=1 pnpm test __tests__/uiTokenBoundary
 *
 * The baseline can ONLY shrink. New code can't add inline-style
 * drift; old code can be migrated one file at a time. This is the
 * structural guarantee that the debt can't re-accumulate after the
 * iter-80 inline-style sweep.
 */
import {
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const BASELINE_PATH = join(
  ROOT,
  "__tests__/__snapshots__/uiTokenBoundary.baseline.json",
);

// Scan everywhere except node_modules / .next / dist / tests /
// stories / snapshots. Notably: packages/ui IS scanned now — the
// design system has to follow its own rules.
const SCAN_ROOTS = [
  join(ROOT, "packages"),
  join(ROOT, "plugins"),
  join(ROOT, "apps/host/app"),
  join(ROOT, "apps/host/src"),
];

const TRACKING_PATTERN = /tracking-\[0\.\d+em\]/g;
const TEXT_SIZE_PATTERN = /text-\[\d+px\]/g;
// Inline style={{ fontSize: "Npx" }} — literal px size
const INLINE_FONT_SIZE_PATTERN =
  /fontSize:\s*["'`]\d+(\.\d+)?px["'`]/g;
// Inline style={{ color/background/borderColor: "#hex" }} — literal hex
const INLINE_HEX_COLOR_PATTERN =
  /(?:color|background|backgroundColor|borderColor|fill|stroke):\s*["'`]#[0-9a-fA-F]{3,8}["'`]/g;

interface OffenderCounts {
  readonly tracking: number;
  readonly textSize: number;
  readonly inlineFontSize: number;
  readonly inlineHexColor: number;
}

type Baseline = Record<string, OffenderCounts>;

function walk(dir: string, acc: string[]): string[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return acc;
  }
  for (const name of entries) {
    const full = join(dir, name);
    let s;
    try {
      s = statSync(full);
    } catch {
      continue;
    }
    if (s.isDirectory()) {
      if (
        name === "node_modules" ||
        name === "dist" ||
        name === ".next" ||
        name === "__snapshots__" ||
        name === "snapshots"
      )
        continue;
      walk(full, acc);
    } else if (
      (name.endsWith(".ts") || name.endsWith(".tsx")) &&
      !name.endsWith(".test.ts") &&
      !name.endsWith(".test.tsx") &&
      !name.endsWith(".stories.tsx") &&
      // Skip the boundary test itself (it carries pattern literals
      // that would otherwise self-match).
      !name.endsWith("uiTokenBoundary.test.ts")
    ) {
      acc.push(full);
    }
  }
  return acc;
}

function countMatches(source: string, pattern: RegExp): number {
  pattern.lastIndex = 0;
  let count = 0;
  while (pattern.exec(source) !== null) count++;
  return count;
}

function scan(): Baseline {
  const offenders: Baseline = {};
  for (const root of SCAN_ROOTS) {
    const files = walk(root, []);
    for (const file of files) {
      const rel = relative(ROOT, file);
      const source = readFileSync(file, "utf-8");
      const counts: OffenderCounts = {
        tracking: countMatches(source, TRACKING_PATTERN),
        textSize: countMatches(source, TEXT_SIZE_PATTERN),
        inlineFontSize: countMatches(source, INLINE_FONT_SIZE_PATTERN),
        inlineHexColor: countMatches(source, INLINE_HEX_COLOR_PATTERN),
      };
      const total =
        counts.tracking +
        counts.textSize +
        counts.inlineFontSize +
        counts.inlineHexColor;
      if (total > 0) {
        offenders[rel] = counts;
      }
    }
  }
  // Deterministic key order so the baseline diff is reviewable.
  const sorted: Baseline = {};
  for (const k of Object.keys(offenders).sort()) {
    sorted[k] = offenders[k] as OffenderCounts;
  }
  return sorted;
}

function loadBaseline(): Baseline {
  if (!existsSync(BASELINE_PATH)) return {};
  const raw = readFileSync(BASELINE_PATH, "utf-8");
  return JSON.parse(raw) as Baseline;
}

function totalOffenders(counts: OffenderCounts): number {
  return (
    counts.tracking +
    counts.textSize +
    counts.inlineFontSize +
    counts.inlineHexColor
  );
}

describe("UI token boundary — one-way ratchet (iter 80z)", () => {
  const current = scan();

  if (process.env["UPDATE_UI_BOUNDARY_BASELINE"] === "1") {
    it("regenerates the baseline (UPDATE_UI_BOUNDARY_BASELINE=1)", () => {
      writeFileSync(
        BASELINE_PATH,
        `${JSON.stringify(current, null, 2)}\n`,
        "utf-8",
      );
      console.log(
        `wrote baseline: ${String(Object.keys(current).length)} files, ${String(
          Object.values(current).reduce((s, c) => s + totalOffenders(c), 0),
        )} total offenders`,
      );
      expect(true).toBe(true);
    });
    return;
  }

  const baseline = loadBaseline();

  it("no file may exceed its baseline offender count", () => {
    const regressions: string[] = [];
    for (const [file, counts] of Object.entries(current)) {
      const base = baseline[file];
      if (base === undefined) continue; // handled by next test
      for (const rule of [
        "tracking",
        "textSize",
        "inlineFontSize",
        "inlineHexColor",
      ] as const) {
        if (counts[rule] > base[rule]) {
          regressions.push(
            `  ${file}: ${rule} ${String(base[rule])} → ${String(counts[rule])}`,
          );
        }
      }
    }
    if (regressions.length > 0) {
      throw new Error(
        `UI-token boundary regressed in ${String(regressions.length)} file(s):\n${regressions.join(
          "\n",
        )}\n\nFix: use Tailwind utility classes from the @theme block (text-meta, text-muted, bg-accent, tracking-eyebrow, rounded-md, etc.) OR compose an @plugin/ui primitive (Eyebrow, Meta, Body, Surface, Callout). If you genuinely need a new offender, regenerate the baseline with UPDATE_UI_BOUNDARY_BASELINE=1 AND add a comment in the diff explaining why.`,
      );
    }
    expect(regressions).toHaveLength(0);
  });

  it("new files may not introduce any offenders", () => {
    const newOffenders: string[] = [];
    for (const [file, counts] of Object.entries(current)) {
      if (baseline[file] === undefined && totalOffenders(counts) > 0) {
        const breakdown = (
          [
            ["tracking", counts.tracking],
            ["textSize", counts.textSize],
            ["inlineFontSize", counts.inlineFontSize],
            ["inlineHexColor", counts.inlineHexColor],
          ] as const
        )
          .filter(([, n]) => n > 0)
          .map(([k, n]) => `${k}:${String(n)}`)
          .join(", ");
        newOffenders.push(`  ${file} (${breakdown})`);
      }
    }
    if (newOffenders.length > 0) {
      throw new Error(
        `${String(newOffenders.length)} new file(s) introduced inline-style drift:\n${newOffenders.join(
          "\n",
        )}\n\nFix: use Tailwind utility classes from the @theme block OR compose an @plugin/ui primitive. New files must start at zero offenders.`,
      );
    }
    expect(newOffenders).toHaveLength(0);
  });

  it("baseline-listed files that hit zero offenders should be removed from baseline", () => {
    // Informational — passes always, but logs files that the
    // developer could remove from the baseline now that they're
    // clean. Useful nudge after a migration commit.
    const cleaned: string[] = [];
    for (const file of Object.keys(baseline)) {
      const c = current[file];
      if (c === undefined || totalOffenders(c) === 0) {
        cleaned.push(file);
      }
    }
    if (cleaned.length > 0 && process.env["VITEST_VERBOSE"] === "1") {
      console.log(
        `[ui-boundary] ${String(cleaned.length)} file(s) now clean — regenerate baseline:\n${cleaned.map((f) => `  ${f}`).join("\n")}`,
      );
    }
    expect(true).toBe(true);
  });
});

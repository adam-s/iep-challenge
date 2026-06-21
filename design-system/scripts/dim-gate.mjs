#!/usr/bin/env node
// GATE for text dimming (consistency-plan §1.2 / §4.3) — secondary text has ONE
// canonical treatment: text-muted-foreground. Opacity modifiers on text
// (`text-muted-foreground/60`, `opacity-70`) mint intermediate greys that exist
// nowhere in the token layer, so every page's "slightly less muted" becomes a
// different value. Two sanctioned exceptions:
//   · opacity-60 — the single whole-element inactive/disabled dim
//   · opacity-0/100 — visibility toggles (hover reveals, transitions)
// Decoration alphas (ring-foreground/10 hairlines, bg-foreground/20 skeleton
// bars) are not text and are not matched. Run: `node scripts/dim-gate.mjs`.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

// per-line allow-list: data-viz fills that legitimately shade with opacity
const ALLOW = [/bg-current opacity-80/];

let failed = 0;

function report(label, hits) {
  if (hits.length) {
    failed += hits.length;
    console.log(`✗ ${label}`);
    hits.forEach((l) => console.log("   " + l));
  } else {
    console.log(`✓ ${label}`);
  }
}

let files = [];
try {
  files = execSync(
    `grep -rlE 'opacity-[0-9]|text-(muted-)?foreground/[0-9]' 'app/(app)' 'app/(auth)' --include='*.tsx'`,
    { encoding: "utf8" },
  )
    .split("\n")
    .filter(Boolean);
} catch {
  files = [];
}

const tokenHits = [];
const opacityHits = [];
for (const f of files) {
  readFileSync(f, "utf8").split("\n").forEach((line, i) => {
    if (ALLOW.some((re) => re.test(line))) return;
    if (/text-(muted-)?foreground\/[0-9]/.test(line)) {
      tokenHits.push(`${f}:${i + 1}: ${line.trim()}`);
    }
    const m = line.match(/\bopacity-(\d+)\b/);
    if (m && !["0", "60", "100"].includes(m[1])) {
      opacityHits.push(`${f}:${i + 1}: ${line.trim()}`);
    }
  });
}

report("no text-foreground/N or text-muted-foreground/N — use text-muted-foreground", tokenHits);
report("no opacity-* except 0/60/100 — opacity-60 is the one inactive dim", opacityHits);

if (failed) {
  console.log(`\n${failed} dim violation(s) — secondary text is text-muted-foreground; inactive elements are opacity-60.`);
  process.exit(1);
}
console.log("\ndim-gate: clean.");

#!/usr/bin/env node
// GATE for the Num element — `tabular-nums` is OWNED by <Num> (num.tsx); a numeric
// figure rendered at a call site must go through <Num>, so the consolidation can't
// silently reopen. Mirrors heading-gate / datetime-gate, but with line-content
// allowances for the few surfaces that legitimately carry their own digit
// alignment and are NOT a Num content render:
//   • <Badge …> count chips — the Badge owns the chip; a 1–2 digit count aligns
//     inside it without minting a mono Num.
//   • native number fields (<Input …> / type="number") — a form control, not a
//     display figure; no Num span can live inside an <input>.
//   • the typography reference page — it demonstrates the tabular-nums font
//     feature itself, so the raw utility is the subject, not drift.
// Run: `node scripts/num-gate.mjs`.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const PATHS = "'app/(app)' 'app/(auth)'";

// A tabular-nums occurrence is allowed only when it belongs to a recognized owner
// (above). Badge/Input markers can sit a few lines away from the className in a
// multi-line JSX element, so the allowance is checked against a small WINDOW of
// source around the hit, not just the hit line. Path-scoped allowances (the
// typography reference) match the file path directly.
const ELEMENT_ALLOW = [
  /\bBadge\b/, // count chip — owns its own digit alignment
  /<Input\b/, // native field
  /type="number"/, // native field
];
const PATH_ALLOW = [/gallery\/typography\/page\.tsx$/];
const WINDOW = 4; // lines of context to scan for an owner marker

let out = "";
try {
  out = execSync(`grep -rn "tabular-nums" ${PATHS}`, { encoding: "utf8" });
} catch {
  out = ""; // grep exits 1 when there are no matches — that's a pass
}

const fileCache = new Map();
const lines = (file) => {
  if (!fileCache.has(file)) fileCache.set(file, readFileSync(file, "utf8").split("\n"));
  return fileCache.get(file);
};

const hits = out
  .split("\n")
  .filter(Boolean)
  .filter((hit) => {
    const m = hit.match(/^([^:]+):(\d+):/);
    if (!m) return true;
    const [, file, lineNo] = m;
    if (PATH_ALLOW.some((re) => re.test(file))) return false;
    const src = lines(file);
    const i = Number(lineNo) - 1;
    const window = src.slice(Math.max(0, i - WINDOW), i + WINDOW + 1).join("\n");
    return !ELEMENT_ALLOW.some((re) => re.test(window));
  });

if (hits.length) {
  console.log("✗ hand-rolled tabular-nums — render the figure via <Num>");
  hits.forEach((l) => console.log("   " + l));
  console.log(
    `\n${hits.length} num-gate violation(s) — route the figure through <Num> (num.tsx owns tabular-nums).`,
  );
  process.exit(1);
}
console.log("✓ no hand-rolled tabular-nums — figures render via <Num>");
console.log("\nnum-gate: clean.");

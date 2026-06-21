#!/usr/bin/env node
// GATE for the molecules — a hand-rolled signature that duplicates a registry
// molecule may not appear at a call site, so the consolidation can't reopen.
// Mirrors heading-gate / datetime-gate. Each ban targets the DISTINCTIVE
// fingerprint of one molecule's markup:
//   • Row (list-row) — the indigo left-marker rail `border-l-2 …
//     border-l-transparent` is unique to <Row>; nobody else hand-rolls it.
// As more molecules are consolidated (feed-row, record-header, stat-card,
// deadline-row, card), add their fingerprints here.
// Run: `node scripts/molecule-gate.mjs`.
import { execSync } from "node:child_process";

let failed = 0;
function ban(label, pattern, paths, exclude) {
  const ex = exclude.map((f) => `--exclude=${f}`).join(" ");
  let out = "";
  try {
    out = execSync(`grep -rnE ${JSON.stringify(pattern)} ${paths} ${ex}`, { encoding: "utf8" });
  } catch {
    out = ""; // grep exits 1 when there are no matches — that's a pass
  }
  const hits = out.split("\n").filter(Boolean);
  if (hits.length) {
    failed += hits.length;
    console.log(`✗ ${label}`);
    hits.forEach((l) => console.log("   " + l));
  } else {
    console.log(`✓ ${label}`);
  }
}

const PATHS = "'app/(app)' 'app/(auth)'";

// the indigo left-marker list-row rail is <Row>'s alone
ban(
  "no hand-rolled list row — render via <Row> (the border-l-2 …-transparent rail is its signature)",
  "border-l-2 .*border-l-transparent|border-l-transparent.* border-l-2",
  PATHS,
  ["row.tsx"],
);

if (failed) {
  console.log(`\n${failed} molecule-gate violation(s) — route through the registry molecule.`);
  process.exit(1);
}
console.log("\nmolecule-gate: clean.");

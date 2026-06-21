#!/usr/bin/env node
// GATE for the spacing ladder (consistency-plan §2 / §4.4) — distance is a
// vocabulary: 4/6/8/12/16/24/32px each mean one relationship, so off-ladder
// rungs (20px, 28px, 40px, 10px, 14px) are banned in surface code. The ladder:
//   1 / 1.5  icon↔label    2  same item       3  same group
//   4  sibling cards/groups    6  subsections    8  page sections
// 0.5 (2px) is the sanctioned baseline micro-nudge (mt-0.5 under titles).
// Positional offsets (left-10, top-5, inset-*) are coordinates, not rhythm,
// and are not matched. Primitives (components/ui) own their internal padding.
// Run: `node scripts/rhythm-gate.mjs`.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const BANNED = /(^|[\s"'`{:])(gap|space-y|space-x|p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr)-(5|7|9|10|2\.5|3\.5)\b/;
const ARBITRARY = /(^|[\s"'`{:])(gap|space-y|space-x|p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr)-\[/;

let files = [];
try {
  files = execSync(`grep -rl 'className' 'app/(app)' 'app/(auth)' --include='*.tsx'`, {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
} catch {
  files = [];
}

let failed = 0;
const hits = { banned: [], arbitrary: [] };
for (const f of files) {
  readFileSync(f, "utf8").split("\n").forEach((line, i) => {
    if (!/["'`][^"'`]*\b(gap|space|p[trblxy]?|m[trblxy]?)-/.test(line)) return;
    if (BANNED.test(line)) hits.banned.push(`${f}:${i + 1}: ${line.trim()}`);
    if (ARBITRARY.test(line)) hits.arbitrary.push(`${f}:${i + 1}: ${line.trim()}`);
  });
}

function report(label, list) {
  if (list.length) {
    failed += list.length;
    console.log(`✗ ${label}`);
    list.forEach((l) => console.log("   " + l));
  } else {
    console.log(`✓ ${label}`);
  }
}

report("no off-ladder spacing (5/7/9/10/2.5/3.5) — use the 1/1.5/2/3/4/6/8 ladder", hits.banned);
report("no arbitrary [Npx] spacing — pick a ladder rung", hits.arbitrary);

if (failed) {
  console.log(`\n${failed} rhythm violation(s) — distance is vocabulary; stay on the ladder.`);
  process.exit(1);
}
console.log("\nrhythm-gate: clean.");

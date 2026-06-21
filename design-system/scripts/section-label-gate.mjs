#!/usr/bin/env node
// GATE for the Eyebrow element (SectionLabel) — NARROW by necessity. The micro-
// uppercase signature is shared across roles: section eyebrows (SectionLabel),
// <dt>/<label> field-labels, <th> table-headers, and inline status/button micro-
// labels that inherit their parent's colour. So the gate bans only the *full
// canonical eyebrow* — `text-micro font-medium uppercase tracking-[0.12em]` + a
// muted/primary colour — on a <div>/<span>: that exact combination IS a section
// eyebrow and must be <SectionLabel>. Field-labels (different tag), table-headers
// (different tag), and colour-inheriting inline labels (no explicit muted/primary,
// or no font-medium) are correctly NOT matched. Backstop, not proof.
// Run: `node scripts/section-label-gate.mjs`.
import { execSync } from "node:child_process";

let failed = 0;
function ban(label, pattern, paths, exclude) {
  const ex = exclude.map((f) => `--exclude=${f}`).join(" ");
  let out = "";
  try {
    out = execSync(`grep -rnE ${JSON.stringify(pattern)} ${paths} ${ex}`, { encoding: "utf8" });
  } catch {
    out = "";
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

// STRICT (consistency-plan §4.2): the muted/primary eyebrow on ANY tag — div,
// span, dt, th, label, Badge, anything — is a SectionLabel. The old gate only
// matched div/span/dt/dd/p, which let TableHead/th/label hand-rolls drift past.
ban(
  "no hand-rolled canonical eyebrow on any element — render via <SectionLabel> (use as= for the tag)",
  "<[A-Za-z][^>]*text-micro font-medium uppercase tracking-\\[0\\.12em\\] text-(muted-foreground|primary)",
  "'app/(app)' 'app/(auth)' components",
  ["section.tsx", "table.tsx"],
);

// CANONICAL-STRING scan (consistency-plan §1.1): caps appear at exactly one
// size, weight, and tracking. Colour-VARIABLE micro-labels (status eyebrows,
// tone-driven pills) legitimately stay hand-rolled — but their type must still
// be the canonical `text-micro font-medium … tracking-[0.12em]` string, so the
// only thing that ever varies is colour. Catches drifted tracking (0.08em),
// missing weight, and uppercase at non-micro sizes. Skips comments/prose (the
// class must sit inside a quoted string) and the gallery's reference copy.
import { execSync as ex } from "node:child_process";
import { readFileSync } from "node:fs";

let scanHits = [];
let scanFiles = [];
try {
  scanFiles = ex(`grep -rl uppercase 'app/(app)' 'app/(auth)' components --include='*.tsx'`, { encoding: "utf8" })
    .split("\n")
    .filter(Boolean)
    .filter((f) => !f.includes("/gallery/") && !f.endsWith("section.tsx") && !f.endsWith("table.tsx"));
} catch {
  scanFiles = [];
}
for (const f of scanFiles) {
  readFileSync(f, "utf8").split("\n").forEach((line, i) => {
    if (!/["'`][^"'`]*\buppercase\b/.test(line)) return; // not a class string
    const ok = /text-micro/.test(line) && /font-medium/.test(line) && /tracking-\[0\.12em\]/.test(line);
    if (!ok) scanHits.push(`${f}:${i + 1}: ${line.trim()}`);
  });
}
if (scanHits.length) {
  failed += scanHits.length;
  console.log("✗ uppercase must carry the canonical string: text-micro font-medium tracking-[0.12em]");
  scanHits.forEach((l) => console.log("   " + l));
} else {
  console.log("✓ uppercase must carry the canonical string: text-micro font-medium tracking-[0.12em]");
}

if (failed) {
  console.log(`\n${failed} eyebrow violation(s) — route canonical eyebrows through <SectionLabel>.`);
  process.exit(1);
}
console.log("\nsection-label-gate: clean.");

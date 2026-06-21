#!/usr/bin/env node
// GATE for the Heading element — a semantic heading tag (<h1>–<h6>) carrying a
// title size must render through <Heading>, so the consolidation can't reopen.
// Scoped to heading TAGS on purpose: text-hero/text-title are shared with Num
// (big stat figures), but Num renders a <span>, never an <h*> — so banning the
// sizes ON heading tags is precise. `text-body font-semibold` on an <h*> is the
// card-title tier. Mirrors datetime-gate. Run: `node scripts/heading-gate.mjs`.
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

const PATHS = "'app/(app)' 'app/(auth)' components";

// STRICT (consistency-plan §4.1): a heading tag may not carry ANY font-size or
// font-weight utility inline — type is owned by <Heading>'s variants. The old
// gate banned only text-hero/text-title/`text-body font-semibold`, which let 29
// `text-body font-medium` hand-rolls drift past it. className on <Heading>
// positions (mt-*, truncate, max-w-*, leading-*); it never restyles the type.
ban(
  "no <h1-6> with a text-size or font-weight class — render via <Heading>",
  "<h[1-6][^>]*\\b(text-(hero|title|body|label|micro|xs|sm|base|lg|[0-9]?xl|\\[)|font-(thin|light|normal|medium|semibold|bold|black))",
  PATHS,
  ["heading.tsx"],
);

if (failed) {
  console.log(`\n${failed} heading-gate violation(s) — route them through <Heading>.`);
  process.exit(1);
}
console.log("\nheading-gate: clean.");

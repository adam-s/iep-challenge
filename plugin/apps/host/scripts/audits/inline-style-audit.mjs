#!/usr/bin/env node
/**
 * inline-style-audit.mjs — pattern audit for inline `style={{}}`
 * blocks across the plugin/ monorepo (iter 80cc).
 *
 * Walks every .tsx (skipping node_modules / .next / dist / tests /
 * stories / snapshots), extracts every `style={{ … }}` block, hashes
 * each by its NORMALIZED property set (whitespace-stripped, sorted
 * keys), groups by hash, prints the top-N most-frequent shapes with
 * counts + file:line references.
 *
 * Use after Phase BB / CC commits to see what the next extraction
 * candidate is. Anything with count ≥ 10 should probably become
 * a primitive (or extend an existing one).
 *
 * Usage:
 *   node apps/host/scripts/audits/inline-style-audit.mjs           # top 20
 *   node apps/host/scripts/audits/inline-style-audit.mjs --top 50  # top 50
 *   node apps/host/scripts/audits/inline-style-audit.mjs --raw     # all groups
 *   node apps/host/scripts/audits/inline-style-audit.mjs --csv     # tab-sep
 *
 * Exits 0 always (informational tool, not a check).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = fileURLToPath(new URL("../../../..", import.meta.url));

const args = process.argv.slice(2);
const topIdx = args.indexOf("--top");
const TOP = topIdx >= 0 ? Number(args[topIdx + 1] ?? 20) : 20;
const RAW = args.includes("--raw");
const CSV = args.includes("--csv");

const SCAN_ROOTS = [
  join(REPO_ROOT, "packages"),
  join(REPO_ROOT, "plugins"),
  join(REPO_ROOT, "apps/host/app"),
  join(REPO_ROOT, "apps/host/src"),
];

function walk(dir, acc) {
  let entries;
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
      name.endsWith(".tsx") &&
      !name.endsWith(".test.tsx") &&
      !name.endsWith(".stories.tsx")
    ) {
      acc.push(full);
    }
  }
  return acc;
}

/**
 * Pull every `style={{ ... }}` block from a source. Handles balanced
 * braces via a depth counter; conservative (skips inline blocks that
 * span ternary expressions returning two style objects).
 */
function extractStyleBlocks(source, file) {
  const blocks = [];
  let i = 0;
  while (i < source.length) {
    const m = source.indexOf("style={{", i);
    if (m === -1) break;
    // Scan forward, balancing braces, until we close `style={{...}}`
    // (which is two `}`s closing the object and the JSX-expression).
    let depth = 2; // already past `{{`
    let j = m + "style={{".length;
    let body = "";
    while (j < source.length && depth > 0) {
      const ch = source[j];
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
      if (depth > 0) body += ch;
      j++;
    }
    // Find line number of m
    let line = 1;
    for (let k = 0; k < m; k++) if (source[k] === "\n") line++;
    blocks.push({
      file: relative(REPO_ROOT, file),
      line,
      body: body.trim(),
    });
    i = j;
  }
  return blocks;
}

/**
 * Normalize a style body so semantically-identical blocks hash to
 * the same shape. Drops values (keeps only property NAMES), lowers
 * + sorts.
 *
 *   "{ background: 'red', color: x ? 'blue' : 'green' }"
 *   →  "background+color"
 */
function shape(body) {
  // Extract property names — match `\bword:\s*` patterns. Skip
  // nested objects (their `key:` would also match) — heuristic OK
  // because inline-style nesting is rare in this codebase.
  const props = [];
  const seen = new Set();
  const propRe = /(?:^|[,\s{(])([A-Za-z][A-Za-z0-9]*)\s*:/g;
  let m;
  while ((m = propRe.exec(body)) !== null) {
    const name = m[1];
    if (seen.has(name)) continue;
    seen.add(name);
    props.push(name);
  }
  return props.sort().join("+") || "(empty)";
}

function main() {
  const files = SCAN_ROOTS.flatMap((r) => walk(r, []));
  const allBlocks = [];
  for (const f of files) {
    try {
      const src = readFileSync(f, "utf-8");
      allBlocks.push(...extractStyleBlocks(src, f));
    } catch {
      // ignore unreadable
    }
  }

  // Group by shape
  const groups = new Map();
  for (const b of allBlocks) {
    const sh = shape(b.body);
    const g = groups.get(sh) ?? { shape: sh, count: 0, refs: [] };
    g.count++;
    g.refs.push(b);
    groups.set(sh, g);
  }

  const sorted = [...groups.values()].sort((a, b) => b.count - a.count);
  const shown = RAW ? sorted : sorted.slice(0, TOP);

  if (CSV) {
    console.log(`count\tshape\texample`);
    for (const g of shown) {
      const ex = g.refs[0];
      console.log(`${g.count}\t${g.shape}\t${ex.file}:${ex.line}`);
    }
    return;
  }

  console.log(
    `== inline-style pattern audit ==\n` +
      `total blocks: ${allBlocks.length}\n` +
      `distinct shapes: ${groups.size}\n` +
      `files scanned: ${files.length}\n`,
  );

  const headerWidth = String(shown[0]?.count ?? 0).length + 1;
  for (const g of shown) {
    const countStr = String(g.count).padStart(headerWidth, " ");
    console.log(`\n${countStr}× ${g.shape}`);
    const examples = g.refs.slice(0, 3);
    for (const ex of examples) {
      console.log(`     ${ex.file}:${ex.line}`);
    }
    if (g.refs.length > 3) {
      console.log(`     … and ${g.refs.length - 3} more`);
    }
  }
}

main();

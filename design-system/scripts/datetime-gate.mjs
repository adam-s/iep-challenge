#!/usr/bin/env node
// GATE for the Timestamp element — the raw ingredients may not appear outside
// their home, so the consolidation can't silently reopen:
//   1. all date/time formatting goes through lib/datetime.ts (no inline toLocale*)
//   2. all timestamps render through <Timestamp> (no raw <time> elements elsewhere)
// Mirrors the `no-adhoc-surface` grep-ban style. Run: `node scripts/datetime-gate.mjs`.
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

// 1 · date/time formatting is centralized in lib/datetime.ts
ban(
  "no inline toLocale* — format via lib/datetime.ts",
  "toLocale(Date|Time)?String",
  "'app/(app)' 'app/(auth)' components lib",
  ["datetime.ts"],
);

// 2 · timestamps render through <Timestamp>
ban(
  "no raw <time> — render via <Timestamp>",
  "<time[ >]",
  "'app/(app)' 'app/(auth)' components",
  ["timestamp.tsx"],
);

// 3 · one Clock icon for every deadline — AlarmClock is the named anti-pattern
//     (see deadline-pill.tsx). A deadline renders through <DeadlinePill> (which
//     owns the single Clock); AlarmClock must never appear at a call site.
ban(
  "no AlarmClock — one Clock for every deadline, via <DeadlinePill>",
  "AlarmClock",
  "'app/(app)' 'app/(auth)' components",
  ["deadline-pill.tsx"],
);

if (failed) {
  console.log("\n✗ DATETIME GATE FAILED");
  process.exit(1);
}
console.log("\n✓ DATETIME GATE PASSED");

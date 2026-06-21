#!/usr/bin/env node
/**
 * Prune old captured runs from .snapshots/control-room/runs/.
 *
 * Captured runs accumulate one-per-harness-invocation. Disk grows
 * faster than signal: after a few sessions, the "compare with
 * previous run" feature defaults to an mtime-sorted baseline that's
 * older than the current fixture schema — producing misleading diffs
 * (lifecycle×N noise from a state shape that's since changed).
 *
 * Default policy: keep the 3 most recent per workflow. Override via
 * --keep <N>. Use --dry-run to preview what would be deleted before
 * deleting.
 *
 * Usage:
 *   node apps/control-room/scripts/prune-runs.mjs
 *   node apps/control-room/scripts/prune-runs.mjs --dry-run
 *   node apps/control-room/scripts/prune-runs.mjs --keep 5
 *   node apps/control-room/scripts/prune-runs.mjs --workflow teacher-logs-observation-v1
 */
import { readdirSync, rmSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(
  SCRIPT_DIR,
  "..",
  "..",
  "..",
  ".snapshots",
  "control-room",
  "runs",
);

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [k, v] = a.replace(/^--/, "").split("=");
      // Support both `--keep 3` and `--keep=3`
      if (v !== undefined) return [k, v];
      const idx = process.argv.indexOf(`--${k}`);
      const next = process.argv[idx + 1];
      return [k, next && !next.startsWith("--") ? next : "true"];
    }),
);

const KEEP = Number(args.keep ?? 3);
if (!Number.isInteger(KEEP) || KEEP < 1) {
  console.error("--keep must be a positive integer");
  process.exit(2);
}
const DRY_RUN = args["dry-run"] === "true";
const WORKFLOW_FILTER = typeof args.workflow === "string" ? args.workflow : null;

console.log(`root:    ${ROOT}`);
console.log(`keep:    ${KEEP} per workflow`);
console.log(`mode:    ${DRY_RUN ? "DRY-RUN — nothing deleted" : "LIVE — runs WILL be deleted"}`);
if (WORKFLOW_FILTER) console.log(`filter:  ${WORKFLOW_FILTER} only`);
console.log("");

let workflows;
try {
  workflows = readdirSync(ROOT).filter((wf) => {
    try {
      return statSync(resolve(ROOT, wf)).isDirectory();
    } catch {
      return false;
    }
  });
} catch (e) {
  console.error(`could not read ${ROOT}: ${e.message}`);
  process.exit(1);
}

let totalDeleted = 0;
let totalBytesFreed = 0;

for (const wf of workflows) {
  if (WORKFLOW_FILTER && wf !== WORKFLOW_FILTER) continue;
  const wfDir = resolve(ROOT, wf);
  let runs;
  try {
    runs = readdirSync(wfDir)
      .map((name) => {
        try {
          const s = statSync(resolve(wfDir, name));
          if (!s.isDirectory()) return null;
          return { name, mtimeMs: s.mtimeMs, sizeBytes: dirSize(resolve(wfDir, name)) };
        } catch {
          return null;
        }
      })
      .filter((r) => r !== null)
      .sort((a, b) => b.mtimeMs - a.mtimeMs); // newest first
  } catch {
    continue;
  }

  const toDelete = runs.slice(KEEP);
  if (toDelete.length === 0) {
    console.log(`  ${wf.padEnd(42)} ${runs.length} runs · all kept`);
    continue;
  }

  const freedBytes = toDelete.reduce((sum, r) => sum + r.sizeBytes, 0);
  totalDeleted += toDelete.length;
  totalBytesFreed += freedBytes;

  console.log(
    `  ${wf.padEnd(42)} ${runs.length} runs · keeping ${KEEP} · ${DRY_RUN ? "would prune" : "pruning"} ${toDelete.length} (${formatBytes(freedBytes)})`,
  );
  for (const r of toDelete) {
    if (DRY_RUN) {
      console.log(`      − ${r.name}  (${formatBytes(r.sizeBytes)})`);
    } else {
      try {
        rmSync(resolve(wfDir, r.name), { recursive: true, force: true });
        console.log(`      ✗ ${r.name}  (${formatBytes(r.sizeBytes)})`);
      } catch (e) {
        console.log(`      ⚠ failed to delete ${r.name}: ${e.message}`);
      }
    }
  }
}

console.log("");
console.log(
  `${DRY_RUN ? "would delete" : "deleted"}:  ${totalDeleted} runs · ${formatBytes(totalBytesFreed)}`,
);

function dirSize(path) {
  let total = 0;
  try {
    for (const name of readdirSync(path)) {
      const s = statSync(resolve(path, name));
      if (s.isDirectory()) total += dirSize(resolve(path, name));
      else total += s.size;
    }
  } catch {
    // unreadable; treat as 0
  }
  return total;
}

function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

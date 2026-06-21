#!/usr/bin/env node
// Drift detector for the desktop → mobile type duplication convention.
//
// We deliberately don't share types (prototyping; no tight coupling between
// apps). Each mobile file that mirrors a desktop file carries a header line:
//   // SOURCE: prototypes/iep-assessment/src/lib/measurement.ts as of 2026-05-10
// This script walks src/ for those markers, compares the recorded SOURCE
// date against the desktop file's git mtime, and prints a warning when
// mobile is more than DRIFT_DAYS stale.
//
// Informational only — does not exit non-zero. Run from the mobile app dir:
//   node scripts/check-types-drift.mjs

import { readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, "../../..");
const MOBILE = resolve(__dirname, "..");
const DRIFT_DAYS = 30;

const SOURCE_RE = /\/\/\s*SOURCE:\s*(\S+)\s+as of\s+(\d{4}-\d{2}-\d{2})/;

function findFiles(dir, out = []) {
  const entries = execSync(`find "${dir}" -type f -name "*.ts"`, { encoding: "utf8" })
    .trim()
    .split("\n")
    .filter(Boolean);
  return entries;
}

function gitMtime(path) {
  try {
    const out = execSync(
      `git -C "${REPO}" log -1 --format=%aI -- "${path}"`,
      { encoding: "utf8" },
    ).trim();
    return out ? new Date(out) : null;
  } catch {
    return null;
  }
}

function daysBetween(a, b) {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

const mobileFiles = findFiles(resolve(MOBILE, "src"));
const findings = [];

for (const file of mobileFiles) {
  const text = readFileSync(file, "utf8");
  const m = text.match(SOURCE_RE);
  if (!m) continue;
  const [, sourceRel, recordedDateStr] = m;
  const sourceAbs = resolve(REPO, sourceRel);
  let exists = true;
  try {
    statSync(sourceAbs);
  } catch {
    exists = false;
  }
  if (!exists) {
    findings.push({
      kind: "MISSING_SOURCE",
      mobile: file,
      source: sourceRel,
      recorded: recordedDateStr,
    });
    continue;
  }
  const recorded = new Date(recordedDateStr);
  const desktopMtime = gitMtime(sourceAbs);
  if (!desktopMtime) continue;
  const drift = daysBetween(recorded, desktopMtime);
  if (drift > DRIFT_DAYS) {
    findings.push({
      kind: "DRIFT",
      mobile: file.replace(MOBILE + "/", ""),
      source: sourceRel,
      recorded: recordedDateStr,
      desktopUpdated: desktopMtime.toISOString().slice(0, 10),
      driftDays: drift,
    });
  }
}

if (findings.length === 0) {
  console.log("types-drift: no findings (all SOURCE markers within 30 days).");
  process.exit(0);
}

console.log(`types-drift: ${findings.length} finding(s)`);
for (const f of findings) {
  if (f.kind === "MISSING_SOURCE") {
    console.log(`  MISSING  ${f.mobile}`);
    console.log(`    SOURCE: ${f.source} (recorded ${f.recorded}) — file not found in repo`);
  } else {
    console.log(`  STALE    ${f.mobile}`);
    console.log(
      `    SOURCE: ${f.source}  recorded=${f.recorded}  desktop=${f.desktopUpdated}  drift=${f.driftDays}d`,
    );
  }
}

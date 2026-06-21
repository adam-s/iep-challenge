#!/usr/bin/env -S tsx
/**
 * CLI for the harness-run skill — print a per-cell diff between two
 * captured runs of the same workflow.
 *
 * Usage: tsx apps/control-room/scripts/run-diff.ts <workflowId> <currentRunId> <baselineRunId>
 *
 * This file is the CLI/IO layer only — argparse, filesystem reads,
 * and pretty-printing. The 5-signal diff (derived / agreement /
 * expects / console / lifecycle) is the canonical implementation in
 * orchestrator/run-diff.ts. Both this CLI and the dashboard's
 * run-detail page consume the same diffCell + mismatchKey, so a new
 * signal or a bug fix changes one place.
 */
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  diffCell,
  mismatchKey,
  type DiffReason,
} from "../src/orchestrator/run-diff";
import type { ExpectResult } from "../src/orchestrator/expects";
import {
  normalizePersonaSnapshot,
  type PersonaSnapshot,
} from "../src/lib/wire";

const [, , workflowId, currentRunId, baselineRunId] = process.argv;
if (!workflowId || !currentRunId || !baselineRunId) {
  console.error(
    "usage: tsx apps/control-room/scripts/run-diff.ts <workflowId> <currentRunId> <baselineRunId>",
  );
  process.exit(2);
}

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(
  SCRIPT_DIR,
  "..",
  "..",
  "..",
  ".snapshots",
  "control-room",
  "runs",
  workflowId,
);

// Truncate console error messages so a single SQL exception doesn't
// own the entire terminal width.
const CONSOLE_MSG_TRUNC = 160;

type LoadedRun = {
  manifest: {
    workflowId: string;
    runId: string;
    cast: readonly string[];
    stepIds: readonly string[];
  };
  snapshots: Map<string, PersonaSnapshot | null>;
  expectsByStep: Map<number, ExpectResult[]>;
};

async function loadRun(runId: string): Promise<LoadedRun> {
  const manifestRaw = await readFile(
    resolve(ROOT, runId, "manifest.json"),
    "utf8",
  );
  const manifest = JSON.parse(manifestRaw) as LoadedRun["manifest"];
  const snapshots = new Map<string, PersonaSnapshot | null>();
  const expectsByStep = new Map<number, ExpectResult[]>();
  for (let i = 0; i < manifest.stepIds.length; i++) {
    const stepId = manifest.stepIds[i];
    const folder = `${String(i).padStart(4, "0")}-${stepId}`;
    for (const label of manifest.cast) {
      const p = resolve(
        ROOT,
        runId,
        "steps",
        folder,
        "personas",
        `${label}.json`,
      );
      try {
        snapshots.set(
          `${i}:${label}`,
          JSON.parse(await readFile(p, "utf8")) as PersonaSnapshot,
        );
      } catch {
        snapshots.set(`${i}:${label}`, null);
      }
    }
    try {
      const e = await readFile(
        resolve(ROOT, runId, "steps", folder, "expects.json"),
        "utf8",
      );
      expectsByStep.set(i, JSON.parse(e) as ExpectResult[]);
    } catch {
      // step authored no expects
    }
  }
  return { manifest, snapshots, expectsByStep };
}

function truncate(s: string, n: number): string {
  return s.length <= n ? s : `${s.slice(0, n)}…`;
}

type Finding = {
  step: number;
  stepId: string;
  label: string;
  reasons: DiffReason[];
  facts: string[];
};

// tsx transforms scripts as CJS, which forbids top-level await.
// Wrap in an async main() and propagate the exit.
async function main(): Promise<void> {
const cur = await loadRun(currentRunId);
const base = await loadRun(baselineRunId);
const manifest = cur.manifest;

const findings: Finding[] = [];
const rolledUp: Record<DiffReason, number> = {
  derived: 0,
  agreement: 0,
  expects: 0,
  console: 0,
  lifecycle: 0,
};
let changed = 0;

for (let i = 0; i < manifest.stepIds.length; i++) {
  const stepId = manifest.stepIds[i];
  for (const label of manifest.cast) {
    const curSnapRaw = cur.snapshots.get(`${i}:${label}`);
    const baseSnapRaw = base.snapshots.get(`${i}:${label}`);
    const curEx = (cur.expectsByStep.get(i) ?? []).filter(
      (r) => r.actor === label,
    );
    const baseEx = (base.expectsByStep.get(i) ?? []).filter(
      (r) => r.actor === label,
    );
    const d = diffCell({
      current: curSnapRaw,
      baseline: baseSnapRaw,
      personaLabel: label,
      currentExpectsForActor: curEx,
      baselineExpectsForActor: baseEx,
    });
    if (d.same) continue;
    changed++;
    for (const r of d.reasons) rolledUp[r]++;
    const isLoud = d.reasons.some(
      (r) => r === "agreement" || r === "expects" || r === "console",
    );
    if (!isLoud) continue;

    const curSnap = curSnapRaw ? normalizePersonaSnapshot(curSnapRaw) : null;
    const baseSnap = baseSnapRaw ? normalizePersonaSnapshot(baseSnapRaw) : null;
    const facts: string[] = [];
    if (d.reasons.includes("expects")) {
      const baseByMarker = new Map(baseEx.map((r) => [r.marker, r]));
      for (const r of curEx) {
        const b = baseByMarker.get(r.marker);
        if (!b)
          facts.push(
            `expect: ${r.kind} ${r.marker} → new (${r.passed ? "PASS" : "FAIL"})`,
          );
        else if (r.passed !== b.passed)
          facts.push(
            `expect: ${r.kind} ${r.marker} → ${r.passed ? "PASS" : "FAIL"} (was ${b.passed ? "PASS" : "FAIL"})`,
          );
      }
      for (const r of baseEx) {
        if (!curEx.find((c) => c.marker === r.marker))
          facts.push(`expect: ${r.kind} ${r.marker} → removed`);
      }
    }
    if (d.reasons.includes("agreement") && curSnap?.kind === "changed") {
      const curKeys = new Set(curSnap.agreement.mismatches.map(mismatchKey));
      const baseKeys = new Set(
        (baseSnap?.kind === "changed" ? baseSnap.agreement.mismatches : []).map(
          mismatchKey,
        ),
      );
      for (const k of curKeys) if (!baseKeys.has(k)) facts.push(`mismatch: + ${k}`);
      for (const k of baseKeys) if (!curKeys.has(k)) facts.push(`mismatch: − ${k}`);
    }
    if (d.reasons.includes("console") && curSnap?.kind === "changed") {
      const baseConsoleSet = new Set(
        (baseSnap?.kind === "changed" ? baseSnap.agreement.mismatches : [])
          .filter((m) => m.kind === "console-error")
          .map((m) => m.message),
      );
      for (const m of curSnap.agreement.mismatches) {
        if (m.kind === "console-error" && !baseConsoleSet.has(m.message)) {
          facts.push(`console: ${truncate(m.message, CONSOLE_MSG_TRUNC)}`);
        }
      }
    }
    findings.push({ step: i, stepId, label, reasons: d.reasons, facts });
  }
}

console.log(
  `${manifest.workflowId} (run ${currentRunId} vs baseline ${baselineRunId})`,
);
for (const f of findings) {
  console.log(
    `  ✗ ${String(f.step).padStart(2, "0")}-${f.stepId.padEnd(20)} ${f.label.padEnd(12)} ${f.reasons.join(", ")}`,
  );
  for (const fact of f.facts) console.log(`    ${fact}`);
}
const otherCount = changed - findings.length;
if (otherCount > 0) {
  const rolledStr = Object.entries(rolledUp)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${k}×${n}`)
    .join(" ");
  console.log(
    `  ↻ ${otherCount} other cells changed by reason: ${rolledStr}`,
  );
}
console.log("");
console.log(
  `  http://localhost:4444/runs/${currentRunId}?wf=${encodeURIComponent(manifest.workflowId)}&vs=${encodeURIComponent(baselineRunId)}`,
);
console.log("");
if (changed === 0) {
  console.log("  no signal flipped — clean run");
} else if (findings.length === 0) {
  console.log("  expected change — derived only");
} else {
  const loudReasons = Array.from(
    new Set(
      findings
        .flatMap((f) => f.reasons)
        .filter((r) => r !== "derived" && r !== "lifecycle"),
    ),
  ).sort();
  console.log(`  unexpected ${loudReasons.join("/")} regression — investigate`);
}
}

main().catch((err) => {
  console.error("run-diff failed:", err);
  process.exit(1);
});

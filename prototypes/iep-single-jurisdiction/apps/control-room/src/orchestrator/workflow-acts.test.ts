import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseWorkflow } from "./workflow-schema";

// CI check: every `act` step in every workflow must reference a
// `data-act='<name>'` that's actually emitted by at least one
// element in apps/web. Without this, a missing button surfaces as
// the engine's `selector not visible after 10s` runtime error
// instead of a fast vitest fail.
//
// Implementation: walk apps/web/src/app for every .tsx + .ts file
// and grep for `data-act="<value>"` patterns. Collect the set of
// referenced act names. For each workflow's act steps, check
// membership.

const WORKFLOWS_DIR = path.resolve(__dirname, "../../workflows");
const APP_ROOT = path.resolve(__dirname, "../../../web/src");

// Match every emission path for an act name in apps/web:
//   <button data-act="amendment.record">             → amendment.record
//   <ActButton act="iep.sign" intent="accept">       → iep.sign
//   <ActLink act="pwn.open" href={...}>              → pwn.open
//   {...actAttrs("observation.log", { … })}          → observation.log
// The last form was added when call sites with custom button styling
// migrated off raw data-act= strings; the test needs to see them too
// or the registry-vs-workflow round-trip is silently uncovered.
const ACT_RE =
  /(?:\bdata-act|\bact)=(?:"([^"]+)"|'([^']+)'|{["']([^"']+)["']})|\bactAttrs\(\s*["']([^"']+)["']/g;

function listSourceFiles(root: string): string[] {
  const out: string[] = [];
  function walk(dir: string): void {
    let entries: string[];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry);
      let st;
      try {
        st = statSync(full);
      } catch {
        continue;
      }
      if (st.isDirectory()) {
        if (entry === "node_modules" || entry === ".next") continue;
        walk(full);
      } else if (entry.endsWith(".tsx") || entry.endsWith(".ts")) {
        out.push(full);
      }
    }
  }
  walk(root);
  return out;
}

function collectAvailableActs(files: readonly string[]): Set<string> {
  const acts = new Set<string>();
  for (const f of files) {
    const content = readFileSync(f, "utf8");
    let m: RegExpExecArray | null;
    ACT_RE.lastIndex = 0;
    while ((m = ACT_RE.exec(content)) !== null) {
      const value = m[1] ?? m[2] ?? m[3] ?? m[4];
      if (value) acts.add(value);
    }
  }
  return acts;
}

function workflowActSteps(): Array<{
  workflow: string;
  stepId: string;
  name: string;
}> {
  const out: Array<{ workflow: string; stepId: string; name: string }> = [];
  const files = readdirSync(WORKFLOWS_DIR).filter((f) => f.endsWith(".json"));
  for (const file of files) {
    const raw = JSON.parse(readFileSync(path.join(WORKFLOWS_DIR, file), "utf8"));
    const wf = parseWorkflow(raw);
    for (const step of wf.steps) {
      if (step.kind === "act") {
        out.push({ workflow: file, stepId: step.id, name: step.act.name });
      }
    }
  }
  return out;
}

describe("workflow act names resolve to apps/web data-act elements", () => {
  const sourceFiles = listSourceFiles(APP_ROOT);
  const availableActs = collectAvailableActs(sourceFiles);

  it("apps/web contains at least one data-act attribute (sanity)", () => {
    expect(availableActs.size).toBeGreaterThan(0);
  });

  const actSteps = workflowActSteps();

  for (const step of actSteps) {
    it(`${step.workflow}#${step.stepId} → act ${step.name}`, () => {
      const found = availableActs.has(step.name);
      if (!found) {
        const sortedAvailable = Array.from(availableActs).sort();
        expect(
          found,
          [
            `Workflow ${step.workflow} step ${step.stepId} references act "${step.name}"`,
            `but no data-act="${step.name}" appears anywhere in apps/web/src.`,
            "",
            "Available acts:",
            ...sortedAvailable.slice(0, 24).map((a) => `  ${a}`),
            sortedAvailable.length > 24
              ? `  ... and ${sortedAvailable.length - 24} more`
              : "",
          ]
            .filter(Boolean)
            .join("\n"),
        ).toBe(true);
      }
    });
  }
});

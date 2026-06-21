import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Block 2C — audit coverage boundary. Per OBL-015 + decision-0008,
// every state-mutating server action on a student record must emit
// an audit row inside the same DB transaction as the mutation. This
// test walks every actions.ts under apps/web/src/app and flags any
// file that calls a state-mutating service helper but never invokes
// `audit.emit` (or `emitAudit`). Sibling of packages/ui/src/boundary.test.ts.
//
// The test enforces a structural rule, not a domain one — it can't
// know which mutations need audit. It checks "a mutator was called
// AND no audit was emitted anywhere in the file." When that pairing
// is intentional (the file IS the audit chain; drafts audit on
// finalize; the action runs no SQL at all), add a comment to the
// ALLOWLIST below naming WHY the file is exempt.

const REPO_ROOT = path.resolve(__dirname, "../../../");
const APP_ROOTS = ["apps/web/src/app"];

// Service-layer mutator patterns. Any await on these methods counts
// as a state-mutating call. Names mirror the conventions in
// packages/data/src/queries/*.ts (createX / updateX / deleteX /
// upsertX / markX) plus the @iep/domain side-effect verbs used in
// scenario replay (appendScenarioEvent).
const MUTATOR_PATTERN =
  /\bservices\.[a-zA-Z]+\.(create|update|delete|upsert|insert|mark|sign|finalize|recordDecision|set|grant|appoint|enter)/;

// Raw Drizzle mutations in a server action (rare — most mutations go
// through services.X helpers). If present, the action is mutating
// state.
const RAW_MUTATION_PATTERN = /\b(tx|db|services\.db)\.(insert|update|delete)\(/;

const AUDIT_PATTERN = /\b(audit\.emit|emitAudit)\b/;

// Files where the boundary doesn't apply, with a one-line reason
// captured in code so a future reader can confirm the rationale
// without git archaeology. Adding a row here is a deliberate choice:
// the rule is generic and the exemption is specific.
const ALLOWLIST: Record<string, string> = {
  // Reserved for files where the boundary doesn't apply. Add an entry
  // with a one-line reason if a "use server" file calls a mutator
  // pattern but legitimately doesn't audit at the action layer (e.g.
  // the mutator IS the audit chain; drafts aggregate into a finalize
  // audit; the action runs no DB writes).
};

interface FileScan {
  relPath: string;
  hasUseServer: boolean;
  mutatorHits: number;
  auditHits: number;
}

function walk(dir: string, out: string[]): void {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    const full = path.join(dir, name);
    if (name === "node_modules" || name === ".next" || name === ".snapshots") continue;
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (name === "actions.ts") out.push(full);
  }
}

function scan(absPath: string): FileScan {
  const relPath = path.relative(REPO_ROOT, absPath);
  const content = readFileSync(absPath, "utf8");
  const lines = content.split("\n");
  // The "use server" directive starts and ends with quote marks, so
  // word boundaries (\b) don't match adjacent to them. Detect by
  // substring instead.
  const hasUseServer =
    content.includes('"use server"') || content.includes("'use server'");
  let mutatorHits = 0;
  let auditHits = 0;
  for (const line of lines) {
    if (MUTATOR_PATTERN.test(line) || RAW_MUTATION_PATTERN.test(line)) {
      mutatorHits += 1;
    }
    if (AUDIT_PATTERN.test(line)) auditHits += 1;
  }
  return { relPath, hasUseServer, mutatorHits, auditHits };
}

describe("audit coverage boundary", () => {
  it("every state-mutating server action emits audit (decision-0008 / OBL-015)", () => {
    const files: string[] = [];
    for (const root of APP_ROOTS) {
      walk(path.join(REPO_ROOT, root), files);
    }

    const scans = files.map(scan);

    // A real failure: a "use server" action file that calls a service
    // mutator (or raw Drizzle insert/update/delete) and never emits
    // audit. Allowlisted files are filtered out.
    const failures = scans.filter(
      (s) =>
        s.hasUseServer &&
        s.mutatorHits > 0 &&
        s.auditHits === 0 &&
        !(s.relPath in ALLOWLIST),
    );

    expect(
      failures.map((f) => f.relPath),
      [
        "Server actions modifying student records must emit audit",
        "rows in the same transaction (decision-0008 / OBL-015).",
        "",
        "If a file legitimately doesn't audit (the mutator IS the audit",
        "chain; draft state aggregates into a finalize audit; the action",
        "runs no DB writes), add a row to the ALLOWLIST in this test",
        "file with a one-line reason.",
        "",
        "Files missing audit emission:",
        ...failures.map((f) => `  ${f.relPath} (${f.mutatorHits} mutator calls, 0 audit emits)`),
      ].join("\n"),
    ).toEqual([]);
  });

  it("the allowlist names every exempt file by its current path", () => {
    // If an allowlist entry's path stops existing (file renamed or
    // deleted), the boundary loses meaning silently — the exemption
    // never matches anything, but the rule still doesn't block the
    // ghost. This test fails the boundary if the allowlist drifts
    // out of sync with the repo.
    const files: string[] = [];
    for (const root of APP_ROOTS) {
      walk(path.join(REPO_ROOT, root), files);
    }
    const existing = new Set(files.map((f) => path.relative(REPO_ROOT, f)));
    const ghosts = Object.keys(ALLOWLIST).filter((k) => !existing.has(k));
    expect(ghosts, `Allowlist entries pointing at non-existent files:\n${ghosts.join("\n")}`)
      .toEqual([]);
  });
});

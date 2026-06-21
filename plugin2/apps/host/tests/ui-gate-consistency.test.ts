/**
 * UI gate consistency probe — static codebase scan.
 *
 * Every `data-act="<policy-id>"` attribute in the UI is a contract:
 * the marked element fires policy `<policy-id>` at the framework
 * boundary. If the value typos (case_manager vs case-manager), the
 * runtime DOM still renders the element but the framework's
 * `canPerform` never matches, masking the gate in production. This
 * test catches the typo at boot:
 *
 *   1. Walk every .tsx file under `plugins/<name>/src/` and
 *      `apps/host/src/`.
 *   2. Grep for `data-act="..."` (string literal) and
 *      `data-act={\`...\`}` (template literal with a static prefix).
 *   3. Boot the host + collect every registered policy id.
 *   4. Assert each `data-act` value resolves to a real policy id
 *      (or a known template prefix when the value is dynamic).
 *
 * Pairs with `apps/host/scripts/verify-ui-gates.mjs` (the live-server
 * runtime probe) — this test catches the typo class statically; the
 * script catches the policy-vs-DOM disagreement class dynamically.
 */
import { promises as fs } from "node:fs";
import { join, resolve } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import amendmentPlugin from "@plugin/plugin-amendment";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import consentPlugin from "@plugin/plugin-consent";
import documentPlugin from "@plugin/plugin-document";
import directoryPlugin from "@plugin/plugin-directory";
import eligibilityPlugin from "@plugin/plugin-eligibility";
import evaluationPlugin from "@plugin/plugin-evaluation";
import iepPlugin from "@plugin/plugin-iep";
import iepMeetingPlugin from "@plugin/plugin-iep-meeting";
import manifestationPlugin from "@plugin/plugin-manifestation";
import matterPlugin from "@plugin/plugin-matter";
import meetingPlugin from "@plugin/plugin-meeting";
import meetingNoticePlugin from "@plugin/plugin-meeting-notice";
import messagesPlugin from "@plugin/plugin-messages";
import pwnPlugin from "@plugin/plugin-pwn";
import workflowPlugin from "@plugin/plugin-workflow";

const REPO_ROOT = resolve(__dirname, "..", "..", "..");
const SCAN_ROOTS = [join(REPO_ROOT, "plugins"), join(REPO_ROOT, "apps", "host", "src")];

const TEMPLATE_PREFIXES: ReadonlyArray<{ prefix: string; allowed: ReadonlyArray<string> }> = [
  {
    prefix: "pwn",
    allowed: ["pwn.send", "pwn.acknowledge", "pwn.void", "pwn.object"],
  },
];

// Some `data-act` values aren't policy ids — they're synthetic markers
// for click-driven harnesses to find non-binding affordances (a "locked"
// hint, an "open composer" link). They're allowlisted explicitly so the
// scan doesn't flag them as missing policies. Keep this list short and
// suffixed with `*.openComposer` or `*.lockedHint`-style conventions so
// new markers fit the existing pattern, not invent new vocabulary.
const SYNTHETIC_MARKERS: ReadonlySet<string> = new Set([
  "iep.lockedHint",
  "iep.openComposer",
  "meeting-notice.openComposer",
  "pwn.openComposer",
  "directory.guardian.openComposer",
  "workflow.open",
]);

async function walkTsx(dir: string): Promise<string[]> {
  const out: string[] = [];
  async function recurse(p: string): Promise<void> {
    let entries;
    try {
      entries = await fs.readdir(p, { withFileTypes: true });
    } catch {
      return; 
    }
    for (const e of entries) {
      const full = join(p, e.name);
      if (e.isDirectory()) {
        if (e.name === "node_modules" || e.name === ".next" || e.name === "dist") continue;
        await recurse(full);
      } else if (e.isFile() && (e.name.endsWith(".tsx") || e.name.endsWith(".ts"))) {
        out.push(full);
      }
    }
  }
  await recurse(dir);
  return out;
}

interface FoundAct {
  readonly file: string;
  readonly line: number;
  readonly value: string;
  readonly dynamic: boolean;
}

async function scanForDataAct(): Promise<readonly FoundAct[]> {
  const files: string[] = [];
  for (const root of SCAN_ROOTS) {
    const more = await walkTsx(root);
    files.push(...more);
  }
  const out: FoundAct[] = [];

  
  const reLiteral = /\bdata-act\s*=\s*"([^"]+)"/g;
  const reTemplate = /\bdata-act\s*=\s*\{\s*`([a-z_]+)\.\$\{[^}]+\}/g;
  for (const file of files) {
    if (file.endsWith(".test.ts") || file.endsWith(".test.tsx")) continue;
    const content = await fs.readFile(file, "utf-8");
    const lines = content.split("\n");
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i] ?? "";
      let m: RegExpExecArray | null;
      reLiteral.lastIndex = 0;
      while ((m = reLiteral.exec(line)) !== null) {
        out.push({ file, line: i + 1, value: m[1] ?? "", dynamic: false });
      }
      reTemplate.lastIndex = 0;
      while ((m = reTemplate.exec(line)) !== null) {
        out.push({ file, line: i + 1, value: m[1] ?? "", dynamic: true });
      }
    }
  }
  return out;
}

describe("UI gate consistency — static scan", () => {
  it("every data-act value resolves to a registered policy id or known template prefix", async () => {
    const sqlite = new Database(":memory:");
    sqlite.pragma("foreign_keys = ON");
    const dbClient = drizzle(sqlite);
    const { host } = await createTestHost({
      plugins: [
        breadcrumbPlugin,
        matterPlugin,
        documentPlugin,
        iepPlugin,
        directoryPlugin,
        workflowPlugin,
        pwnPlugin,
        messagesPlugin,
        // F.2 / F.4 / G plugins — surfaces touched in matter-workspace
        // contribute data-act markers for these.
        amendmentPlugin,
        consentPlugin,
        eligibilityPlugin,
        evaluationPlugin,
        iepMeetingPlugin,
        manifestationPlugin,
        meetingPlugin,
        meetingNoticePlugin,
      ],
      dbClient,
    });

    // Build the set of every contributed policy id (action + read).
    const policyIds = new Set<string>();
    for (const plugin of host.plugins) {
      for (const policy of plugin.contributes.accessControl?.policies ?? []) {
        policyIds.add(policy.id);
      }
    }
    // Also accept every registered server-action's qualified name —
    // open-policy actions don't contribute a PolicyDef but still have
    // a data-act-worthy id.
    for (const entry of host.serverActionRegistry.list()) {
      policyIds.add(entry.qualifiedName);
    }

    const found = await scanForDataAct();
    expect(found.length, "no data-act attributes found anywhere — scan misconfigured").toBeGreaterThan(0);

    const violations: string[] = [];
    for (const f of found) {
      if (f.dynamic) {
        // Template literal: the captured value is the static prefix
        // (e.g., "pwn" from data-act={`pwn.${event.toLowerCase()}`}).
        // Look up the prefix in the allowlist; assert at least one
        // matching policy id exists.
        const entry = TEMPLATE_PREFIXES.find((p) => p.prefix === f.value);
        if (entry === undefined) {
          violations.push(
            `${f.file}:${String(f.line)} — dynamic data-act prefix "${f.value}" has no allowlist entry`,
          );
          continue;
        }
        const missing = entry.allowed.filter((id) => !policyIds.has(id));
        if (missing.length > 0) {
          violations.push(
            `${f.file}:${String(f.line)} — dynamic data-act prefix "${f.value}" references unknown policies: ${missing.join(", ")}`,
          );
        }
        continue;
      }
      if (SYNTHETIC_MARKERS.has(f.value)) continue;
      if (!policyIds.has(f.value)) {
        violations.push(
          `${f.file}:${String(f.line)} — data-act="${f.value}" is not a registered policy or action id`,
        );
      }
    }
    expect(violations).toEqual([]);
  });

  it("every gated affordance is in at least one .tsx (no orphan markers)", async () => {
    // Sanity check the inverse direction: the data-act markers we
    // KNOW we care about (the load-bearing gated affordances) should
    // be present somewhere. New surfaces extend this list.
    const required: ReadonlyArray<string> = [
      "directory.addPerson", // AddPersonButton
      // PWN transitions render dynamically via template — verified by
      // the "dynamic prefix" branch above.
    ];
    const found = await scanForDataAct();
    const literalValues = new Set(found.filter((f) => !f.dynamic).map((f) => f.value));
    const missing = required.filter((id) => !literalValues.has(id));
    expect(
      missing,
      `expected to find data-act for: ${missing.join(", ")}`,
    ).toEqual([]);
  });
});

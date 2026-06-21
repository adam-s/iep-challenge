import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Drift guard for docs/case-management-research/enforcement-map.md.
//
// The map is the canonical claim of which obligations are enforced
// end-to-end. Every row marked ✅ implies "there is code under
// packages/ or apps/web/ that enforces this obligation." The map's
// "Primary code" column points at file paths, but the monorepo lift
// moved enforcement out of prototypes/ and the paths went stale.
//
// This guard turns that into a build failure: for every ✅ row,
// at least one tracked file under packages/ or apps/web/ must
// reference the OBL code. If the map over-promises (claims ✅ for
// an obligation no code mentions), this test fails and either:
//   - the surface needs to be lifted from prototypes/, OR
//   - the map row needs to be downgraded to ⚠ or ❌.

const REPO_ROOT = resolve(__dirname, "../../../..");
const MAP_PATH = resolve(
  REPO_ROOT,
  "docs/case-management-research/enforcement-map.md",
);

interface MapRow {
  obl: string;
  title: string;
  status: "enforced" | "partial" | "missing" | "deferred";
}

function parseEnforcementMap(): MapRow[] {
  const text = readFileSync(MAP_PATH, "utf8");
  const rows: MapRow[] = [];
  // Match `| [OBL-XXX](anything) | TITLE | CITATION | STATUS | ...`
  // STATUS is one of ✅ ⚠ ❌ 〰.
  const rowRe = /^\|\s*\[(OBL-\d{3})\]\([^)]*\)\s*\|\s*([^|]+?)\s*\|\s*[^|]*\|\s*([✅⚠❌〰])/gmu;
  let m: RegExpExecArray | null;
  while ((m = rowRe.exec(text)) !== null) {
    const [, obl, title, marker] = m;
    const status =
      marker === "✅"
        ? "enforced"
        : marker === "⚠"
          ? "partial"
          : marker === "❌"
            ? "missing"
            : "deferred";
    rows.push({ obl, title, status });
  }
  return rows;
}

function codeReferencesObl(obl: string): string[] {
  // git grep is the cheapest cross-package search; respects .gitignore
  // and runs against tracked files only. Empty result → no references.
  try {
    const out = execSync(
      `git grep -l "${obl}" -- packages apps/web`,
      { cwd: REPO_ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    );
    return out.trim() === "" ? [] : out.trim().split("\n");
  } catch {
    // git grep exits non-zero on no match.
    return [];
  }
}

describe("enforcement-map.md ✅ rows vs code references", () => {
  const rows = parseEnforcementMap();

  it("parses at least one ✅ row (sanity)", () => {
    const enforced = rows.filter((r) => r.status === "enforced");
    expect(enforced.length).toBeGreaterThan(0);
  });

  it("every ✅ row has a code reference under packages/ or apps/web/", () => {
    const enforced = rows.filter((r) => r.status === "enforced");
    const overpromised = enforced.filter(
      (r) => codeReferencesObl(r.obl).length === 0,
    );

    if (overpromised.length > 0) {
      const lines = overpromised
        .map((r) => `  - ${r.obl} (${r.title})`)
        .join("\n");
      throw new Error(
        `enforcement-map.md marks the following OBLs as ✅ Enforced, ` +
          `but no file under packages/ or apps/web/ references them.\n` +
          `Either lift the surface into the monorepo (and tag the ` +
          `load-bearing mutation/file with the OBL-XXX code) or ` +
          `downgrade the map row to ⚠ / ❌:\n${lines}`,
      );
    }
  });
});

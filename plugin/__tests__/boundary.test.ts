// Workspace boundary test — the rule that prevents circular plugin
// dependencies and enforces the contract surface.
//
// The rule (design doc §13):
//   A file under any "plugins/<name>/src" tree may import from another
//   "plugins/<other>/src" tree ONLY via the type-only seam subpaths:
//     - @plugin/plugin-<other>/apiRefs        (typed ApiRef values)
//     - @plugin/plugin-<other>/extensionPoints (typed ExtensionPoint values)
//   Anything else is a sibling-plugin import that creates a cycle.
//
// This walker enumerates every TS file under each plugin's src directory,
// parses its import statements (regex-based — good enough for the
// straightforward import statements we use), and reports any
// non-permitted sibling-plugin imports.
//
// The set of permitted sibling-plugin imports is also snapshotted via
// toMatchSnapshot so a new permitted import shows up as a diff in
// review.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const PLUGINS_DIR = join(ROOT, "plugins");

const ALLOWED_SUBPATHS = new Set(["apiRefs", "extensionPoints"]);

interface ImportEntry {
  fromFile: string;
  fromPlugin: string;
  toPlugin: string;
  subpath: string | null;
}

/**
 * Enumerate every plugin + module directory under `plugins/`. After
 * D-0040 the workspace layout is `plugins/<name>/` (plugins drop
 * the `plugin-` prefix from the directory; modules use
 * `<host>-module-<name>`). The boundary rule applies to every
 * subdirectory of `plugins/`.
 */
function listPluginPackages(): string[] {
  return readdirSync(PLUGINS_DIR).filter((name) => {
    const stat = statSync(join(PLUGINS_DIR, name));
    return stat.isDirectory();
  });
}

function walk(dir: string, acc: string[]): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const s = statSync(full);
    if (s.isDirectory()) {
      if (name === "node_modules" || name === "dist") continue;
      walk(full, acc);
    } else if (
      (name.endsWith(".ts") || name.endsWith(".tsx")) &&
      !name.endsWith(".test.ts") &&
      !name.endsWith(".test.tsx")
    ) {
      // Test files are exempt: they inherently need to load sibling
      // plugins to compose them in createTestHost. The boundary rule's
      // purpose is preventing runtime cycles, not constraining tests.
      acc.push(full);
    }
  }
  return acc;
}

/** Parse import-from-string targets from a TS file. Naive but good enough. */
function extractImports(source: string): string[] {
  const re = /from\s+["']([^"']+)["']/g;
  const matches: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    if (m[1] !== undefined) matches.push(m[1]);
  }
  return matches;
}

/**
 * Match any `@plugin/<bare>` import where `<bare>` is one of the
 * known plugin/module package names (read from each plugin's
 * package.json). Returns the bare package name + the optional
 * subpath.
 */
function parseSiblingPluginImport(
  spec: string,
  knownNames: ReadonlySet<string>,
): { plugin: string; subpath: string | null } | null {
  const m = /^@plugin\/([^/]+)(?:\/(.+))?$/.exec(spec);
  if (m === null) return null;
  const bare = m[1];
  const subpath = m[2];
  if (bare === undefined) return null;
  if (!knownNames.has(bare)) return null;
  return { plugin: bare, subpath: subpath ?? null };
}

/**
 * Read each plugin/module's package.json to derive the canonical
 * npm name. After D-0040, the on-disk directory name and the npm
 * package name can differ (e.g. `plugins/audiences/` ↔
 * `@plugin/plugin-audiences`). The npm name is the load-bearing
 * identifier; the boundary rule compares against that.
 */
function readPluginManifest(
  dir: string,
): { dirName: string; bareName: string } | null {
  try {
    const pkg = JSON.parse(
      readFileSync(join(dir, "package.json"), "utf-8"),
    ) as { name?: string };
    if (typeof pkg.name !== "string") return null;
    const m = /^@plugin\/(.+)$/.exec(pkg.name);
    if (m === null || m[1] === undefined) return null;
    return { dirName: dir.split("/").pop()!, bareName: m[1] };
  } catch {
    return null;
  }
}

function collectAllPluginImports(): {
  permitted: ImportEntry[];
  violations: ImportEntry[];
} {
  const pluginDirs = listPluginPackages();
  const manifests = pluginDirs
    .map((name) => readPluginManifest(join(PLUGINS_DIR, name)))
    .filter((m): m is { dirName: string; bareName: string } => m !== null);
  const knownNames = new Set(manifests.map((m) => m.bareName));

  const permitted: ImportEntry[] = [];
  const violations: ImportEntry[] = [];

  for (const { dirName, bareName: ownBareName } of manifests) {
    const srcDir = join(PLUGINS_DIR, dirName, "src");
    let files: string[];
    try {
      files = walk(srcDir, []);
    } catch {
      continue; // no src/ directory
    }
    for (const file of files) {
      const source = readFileSync(file, "utf-8");
      const imports = extractImports(source);
      for (const spec of imports) {
        const parsed = parseSiblingPluginImport(spec, knownNames);
        if (parsed === null) continue;
        if (parsed.plugin === ownBareName) continue; // same-plugin import OK
        const entry: ImportEntry = {
          fromFile: relative(ROOT, file),
          fromPlugin: ownBareName,
          toPlugin: parsed.plugin,
          subpath: parsed.subpath,
        };
        if (parsed.subpath !== null && ALLOWED_SUBPATHS.has(parsed.subpath)) {
          permitted.push(entry);
        } else {
          violations.push(entry);
        }
      }
    }
  }

  return { permitted, violations };
}

describe("workspace boundary rule — no sibling-plugin imports except seams", () => {
  it("rejects any sibling-plugin import that isn't via apiRefs / extensionPoints", () => {
    const { violations } = collectAllPluginImports();
    if (violations.length > 0) {
      const formatted = violations
        .map(
          (v) =>
            `  - ${v.fromFile}: imports from @plugin/${v.toPlugin}${v.subpath ? `/${v.subpath}` : ""}`,
        )
        .join("\n");
      throw new Error(
        `Boundary violation: ${String(violations.length)} sibling-plugin import(s) outside the apiRefs/extensionPoints seams:\n${formatted}\n\nFix by routing the import through the target plugin's apiRefs.ts or extensionPoints.ts (the type-only seam), or via the registry at runtime.`,
      );
    }
    expect(violations).toHaveLength(0);
  });

  it("permitted sibling imports match the committed snapshot", () => {
    const { permitted } = collectAllPluginImports();
    // Stable order for snapshot determinism.
    const sorted = [...permitted].sort((a, b) => {
      if (a.fromFile !== b.fromFile) return a.fromFile.localeCompare(b.fromFile);
      if (a.toPlugin !== b.toPlugin) return a.toPlugin.localeCompare(b.toPlugin);
      return (a.subpath ?? "").localeCompare(b.subpath ?? "");
    });
    const lines = sorted.map(
      (e) =>
        `${e.fromFile} -> @plugin/${e.toPlugin}/${e.subpath ?? "(default)"}`,
    );
    expect(lines).toMatchSnapshot();
  });
});

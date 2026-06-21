// Template sanity check.
//
// templates/feature-plugin/ is a scaffold that gets cp+sed'd into a
// new plugins/<name>/. It's not part of the workspace, so vitest +
// typecheck don't see it directly. This test verifies the structural
// expectations: required files exist, every file carries the
// __NAME__ placeholder consistently.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const TEMPLATE_DIR = join(ROOT, "templates", "feature-plugin");

const REQUIRED_FILES = [
  "README.md",
  "package.json",
  "tsconfig.json",
  "src/index.ts",
  "src/index.test.ts",
  "src/apiRefs.ts",
  "src/extensionPoints.ts",
  "src/schema.ts",
  "__fixtures__/example.yml",
];

const PLACEHOLDERS: ReadonlyArray<string> = ["__NAME__", "__Name__"];

function listFiles(dir: string, acc: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) listFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

describe("templates/feature-plugin/", () => {
  it("exists at the expected path", () => {
    expect(existsSync(TEMPLATE_DIR)).toBe(true);
  });

  for (const rel of REQUIRED_FILES) {
    it(`contains ${rel}`, () => {
      expect(existsSync(join(TEMPLATE_DIR, rel))).toBe(true);
    });
  }

  it("every file carries at least one placeholder (no half-renamed copies)", () => {
    // Files that legitimately don't need a placeholder.
    const exempt = new Set(["tsconfig.json"]);
    const all = listFiles(TEMPLATE_DIR);
    const withoutPlaceholder = all
      .filter((f) => !exempt.has(relative(TEMPLATE_DIR, f)))
      .filter((f) => {
        const content = readFileSync(f, "utf-8");
        return !PLACEHOLDERS.some((p) => content.includes(p));
      });
    expect(withoutPlaceholder).toEqual([]);
  });

  it("README documents the cp + both sed steps", () => {
    const readme = readFileSync(join(TEMPLATE_DIR, "README.md"), "utf-8");
    expect(readme).toMatch(/cp -r/);
    expect(readme).toMatch(/sed/);
    for (const placeholder of PLACEHOLDERS) {
      expect(readme).toContain(placeholder);
    }
  });
});

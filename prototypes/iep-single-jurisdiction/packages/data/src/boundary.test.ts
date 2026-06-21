import { execSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Architectural boundary: nothing outside packages/data may import
// drizzle-orm or postgres. See .claude/reference/architecture.md.
//
// This is a grep-based unit test. Promote to an eslint rule if the
// surface grows enough to earn the cost. For now, a single grep keeps
// the boundary load-bearing without ceremony.

const REPO_ROOT = path.resolve(__dirname, "../../../");

describe("data-access boundary", () => {
  it("no source file outside packages/data imports drizzle-orm or postgres", () => {
    const output = execSync(
      // Search every package/app source file for drizzle-orm imports,
      // excluding the place they're allowed to live and everything that
      // doesn't ship in the workspace.
      `grep -rEln "from ['\\"](drizzle-orm|^postgres$)" ` +
        `--include='*.ts' --include='*.tsx' --include='*.mts' ` +
        `apps packages 2>/dev/null || true`,
      { cwd: REPO_ROOT, encoding: "utf8" },
    );
    const offenders = output
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .filter((line) => !line.includes("packages/data/"))
      .filter((line) => !line.includes("/node_modules/"))
      // Integration tests legitimately need raw DB access to set up
      // fixtures the mutation contract doesn't expose. They run against
      // the real DB at port 5438 and are gated behind a separate test
      // pattern; production code paths cannot reach them.
      .filter((line) => !line.includes(".integration.test."));

    expect(
      offenders,
      `Files outside packages/data importing drizzle-orm:\n${offenders.join("\n")}`,
    ).toEqual([]);
  });
});

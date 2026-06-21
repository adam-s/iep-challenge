import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("WWC catalog sync lint surface", () => {
  it("has no script-level ESLint regressions", () => {
    expect(() =>
      execFileSync("npx", ["eslint", "scripts/sync-wwc-catalog.mjs"], {
        cwd: process.cwd(),
        encoding: "utf8",
        stdio: "pipe",
      }),
    ).not.toThrow();
  });
});

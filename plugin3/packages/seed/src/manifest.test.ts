/**
 * The checked-in MANIFEST.md must equal what the registry renders — so the doc can
 * never lie. If this fails, someone changed SCENARIOS without regenerating: run
 * `pnpm --filter @keystone/seed manifest`.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderManifest } from "./manifest.js";

describe("seed manifest", () => {
  it("MANIFEST.md is in sync with the SCENARIOS registry", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const onDisk = readFileSync(join(here, "..", "MANIFEST.md"), "utf8");
    expect(onDisk).toBe(renderManifest());
  });
});

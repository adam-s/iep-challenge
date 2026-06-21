import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileSource } from "./node.js";

describe("fileSource (node-only)", () => {
  const dirs: string[] = [];
  const tmp = () => {
    const d = mkdtempSync(join(tmpdir(), "ks-cfg-"));
    dirs.push(d);
    return d;
  };
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });

  it("reads YAML and JSON layers; an absent overlay file contributes undefined (not a throw)", async () => {
    const d = tmp();
    writeFileSync(join(d, "base.yml"), "hello:\n  maxHits: 30\n");
    writeFileSync(join(d, "over.json"), JSON.stringify({ hello: { maxHits: 10 } }));
    const src = fileSource([
      { id: "base", path: join(d, "base.yml") },
      { id: "over", path: join(d, "over.json") },
      { id: "absent", path: join(d, "nope.yml") },
    ]);
    expect(await src.read({ id: "base" })).toEqual({ hello: { maxHits: 30 } });
    expect(await src.read({ id: "over" })).toEqual({ hello: { maxHits: 10 } });
    expect(await src.read({ id: "absent" })).toBeUndefined();
  });

  it("fingerprint is stable with no change and differs after a file changes", async () => {
    const d = tmp();
    const p = join(d, "c.yml");
    writeFileSync(p, "a: 1\n");
    const src = fileSource([{ id: "c", path: p }]);
    const fp1 = await src.fingerprint();
    expect(await src.fingerprint()).toBe(fp1);
    writeFileSync(p, "a: 222\n"); // different size → fingerprint differs regardless of mtime resolution
    expect(await src.fingerprint()).not.toBe(fp1);
  });
});

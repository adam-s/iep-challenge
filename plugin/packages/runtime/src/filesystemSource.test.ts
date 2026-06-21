import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FilesystemSource } from "./filesystemSource.js";

let dir: string;

beforeEach(async () => {
  dir = await fs.mkdtemp(join(tmpdir(), "fs-source-test-"));
});

afterEach(async () => {
  await fs.rm(dir, { recursive: true, force: true });
});

describe("FilesystemSource", () => {
  it("list returns the configured layer ids in order", async () => {
    const src = new FilesystemSource({
      rootDir: dir,
      layerIds: ["a", "b", "c"],
    });
    const refs = await src.list();
    expect(refs.map((r) => r.id)).toEqual(["a", "b", "c"]);
  });

  it("read of a missing file returns undefined (not an error)", async () => {
    const src = new FilesystemSource({ rootDir: dir, layerIds: ["a"] });
    expect(await src.read({ id: "a" })).toBeUndefined();
  });

  it("read of an unknown (non-listed) layer throws", async () => {
    const src = new FilesystemSource({ rootDir: dir, layerIds: ["a"] });
    await expect(src.read({ id: "phantom" })).rejects.toThrow(
      /unknown layer/,
    );
  });

  it("write creates the file with YAML content", async () => {
    const src = new FilesystemSource({ rootDir: dir, layerIds: ["a"] });
    await src.write({ id: "a" }, { name: "test", count: 7 });
    const raw = await fs.readFile(join(dir, "a.yml"), "utf-8");
    expect(raw).toMatch(/name: test/);
    expect(raw).toMatch(/count: 7/);
  });

  it("round-trips a value through write + read", async () => {
    const src = new FilesystemSource({ rootDir: dir, layerIds: ["a"] });
    const value = {
      gates: [
        { id: "OBL-007", severity: "block" },
        { id: "OBL-008", severity: "warn" },
      ],
    };
    await src.write({ id: "a" }, value);
    expect(await src.read({ id: "a" })).toEqual(value);
  });

  it("fingerprint changes when a layer's content changes", async () => {
    const src = new FilesystemSource({ rootDir: dir, layerIds: ["a"] });
    await src.write({ id: "a" }, { v: 1 });
    const f1 = await src.fingerprint();

    // Wait long enough that mtime resolution catches the second write.
    // Most filesystems have ms-level resolution, but some have second-level.
    await new Promise((resolve) => setTimeout(resolve, 10));

    await src.write({ id: "a" }, { v: 2 });
    const f2 = await src.fingerprint();
    expect(f2).not.toBe(f1);
  });

  it("fingerprint marks missing files", async () => {
    const src = new FilesystemSource({
      rootDir: dir,
      layerIds: ["present", "missing"],
    });
    await src.write({ id: "present" }, { x: 1 });
    const fp = await src.fingerprint();
    expect(fp).toContain("missing:missing");
    expect(fp).toContain("present:");
  });

  it("creates the root directory on first write if it doesn't exist", async () => {
    const nested = join(dir, "nested", "deep");
    const src = new FilesystemSource({
      rootDir: nested,
      layerIds: ["a"],
    });
    await src.write({ id: "a" }, { x: 1 });
    expect(await src.read({ id: "a" })).toEqual({ x: 1 });
  });

  it("supports custom extension", async () => {
    const src = new FilesystemSource({
      rootDir: dir,
      layerIds: ["a"],
      extension: ".yaml",
    });
    await src.write({ id: "a" }, { x: 1 });
    const files = await fs.readdir(dir);
    expect(files).toContain("a.yaml");
  });

  it("write of unknown layer throws", async () => {
    const src = new FilesystemSource({ rootDir: dir, layerIds: ["a"] });
    await expect(src.write({ id: "phantom" }, {})).rejects.toThrow(
      /unknown layer/,
    );
  });

  it("empty file reads as undefined", async () => {
    const src = new FilesystemSource({ rootDir: dir, layerIds: ["a"] });
    await fs.writeFile(join(dir, "a.yml"), "", "utf-8");
    expect(await src.read({ id: "a" })).toBeUndefined();
  });
});

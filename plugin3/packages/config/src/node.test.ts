import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfigData, loadConfigFile } from "./node.js";

describe("config/node loaders", () => {
  const dirs: string[] = [];
  const tmp = () => {
    const d = mkdtempSync(join(tmpdir(), "ks-cfg-"));
    dirs.push(d);
    return d;
  };
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });

  it("loads YAML and JSON into the same data shape; loadConfigFile wraps it as a Config", () => {
    const d = tmp();
    writeFileSync(join(d, "a.yaml"), "backend:\n  port: 7007\n");
    writeFileSync(join(d, "b.json"), JSON.stringify({ backend: { port: 7007 } }));
    expect(loadConfigData(join(d, "a.yaml"))).toEqual({ backend: { port: 7007 } });
    expect(loadConfigData(join(d, "b.json"))).toEqual({ backend: { port: 7007 } });
    expect(loadConfigFile(join(d, "a.yaml")).getNumber("backend.port")).toBe(7007);
  });

  it("throws when the file's top level is not an object", () => {
    const d = tmp();
    writeFileSync(join(d, "scalar.yml"), "42\n");
    expect(() => loadConfigData(join(d, "scalar.yml"))).toThrow(/top-level object/);
  });
});

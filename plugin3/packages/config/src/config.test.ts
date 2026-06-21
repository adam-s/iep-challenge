import { describe, it, expect } from "vitest";
import { readConfig, emptyConfig } from "./index.js";

describe("readConfig", () => {
  const cfg = readConfig({
    backend: { port: 7007, name: "wp", debug: true, database: { path: ":memory:" } },
  });

  it("reads dotted keys with typed getters", () => {
    expect(cfg.getNumber("backend.port")).toBe(7007);
    expect(cfg.getString("backend.name")).toBe("wp");
    expect(cfg.getBoolean("backend.debug")).toBe(true);
    expect(cfg.getOptionalString("backend.missing")).toBeUndefined();
  });

  it("enforces type and presence", () => {
    expect(() => cfg.getString("backend.port")).toThrow(/must be a string/);
    expect(() => cfg.getNumber("backend.missing")).toThrow(/missing required number/);
  });

  it("navigates sub-configs", () => {
    const db = cfg.getConfig("backend.database");
    expect(db.getString("path")).toBe(":memory:");
    expect(cfg.getOptionalConfig("backend.missing")).toBeUndefined();
  });

  it("lists immediate keys and reports presence", () => {
    expect(cfg.keys()).toEqual(["backend"]);
    expect(cfg.getConfig("backend").keys().sort()).toEqual(["database", "debug", "name", "port"]);
    expect(cfg.has("backend.port")).toBe(true);
    expect(cfg.has("nope")).toBe(false);
  });

  it("emptyConfig has no keys", () => {
    expect(emptyConfig().keys()).toEqual([]);
  });
});

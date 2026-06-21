import { describe, expect, it } from "vitest";
import { pgTable, text } from "drizzle-orm/pg-core";
import { TableRegistry } from "./tableRegistry.js";

describe("TableRegistry", () => {
  function buildTable(sql: string) {
    return pgTable(sql, { id: text("id").primaryKey() });
  }

  it("registers tables under their SQL name + plugin id", () => {
    const r = new TableRegistry();
    const t = buildTable("plug_things");
    r.register("plug", "things", t);
    expect(r.has("plug_things")).toBe(true);
    expect(r.get("plug_things")?.pluginId).toBe("plug");
    expect(r.get("plug_things")?.localName).toBe("things");
  });

  it("rejects re-registering the same SQL name", () => {
    const r = new TableRegistry();
    r.register("plug", "things", buildTable("collide"));
    expect(() =>
      r.register("plug", "other", buildTable("collide")),
    ).toThrowError(/duplicate SQL name "collide"/);
  });

  it("forPlugin returns only that plugin's tables", () => {
    const r = new TableRegistry();
    r.register("p1", "a", buildTable("p1_a"));
    r.register("p1", "b", buildTable("p1_b"));
    r.register("p2", "a", buildTable("p2_a"));
    expect(r.forPlugin("p1").map((e) => e.sqlName).sort()).toEqual([
      "p1_a",
      "p1_b",
    ]);
    expect(r.forPlugin("p2").map((e) => e.sqlName)).toEqual(["p2_a"]);
    expect(r.forPlugin("missing")).toEqual([]);
  });

  it("unionSchema returns the combined map keyed by SQL name", () => {
    const r = new TableRegistry();
    const a = buildTable("ua");
    const b = buildTable("ub");
    r.register("p1", "a", a);
    r.register("p2", "b", b);
    const schema = r.unionSchema();
    expect(Object.keys(schema).sort()).toEqual(["ua", "ub"]);
    expect(schema["ua"]).toBe(a);
    expect(schema["ub"]).toBe(b);
  });
});

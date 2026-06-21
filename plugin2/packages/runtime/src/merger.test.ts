import { describe, expect, it } from "vitest";
import { c } from "@plugin/core";
import { merge } from "./merger.js";

describe("merger — scalars + objects", () => {
  it("higher layer wins for a top-level scalar", () => {
    const schema = c.object({ name: c.string() });
    const result = merge(
      [
        { id: "low", value: { name: "from-low" } },
        { id: "high", value: { name: "from-high" } },
      ],
      schema,
    );
    expect(result.value).toEqual({ name: "from-high" });
    expect(result.provenance.get(".name")).toBe("high");
  });

  it("missing in higher layer keeps lower-layer value", () => {
    const schema = c.object({ name: c.string(), color: c.string() });
    const result = merge(
      [
        { id: "low", value: { name: "name-low", color: "blue" } },
        { id: "high", value: { name: "name-high" } },
      ],
      schema,
    );
    expect(result.value).toEqual({ name: "name-high", color: "blue" });
    expect(result.provenance.get(".name")).toBe("high");
    expect(result.provenance.get(".color")).toBe("low");
  });

  it("recurses into nested objects", () => {
    const schema = c.object({
      district: c.object({
        name: c.string(),
        size: c.number(),
      }),
    });
    const result = merge(
      [
        { id: "federal", value: { district: { name: "Default", size: 100 } } },
        { id: "district", value: { district: { name: "Springfield" } } },
      ],
      schema,
    );
    expect(result.value).toEqual({
      district: { name: "Springfield", size: 100 },
    });
    expect(result.provenance.get(".district.name")).toBe("district");
    expect(result.provenance.get(".district.size")).toBe("federal");
  });
});

describe("merger — enum floor enforcement", () => {
  it("higher layer can NARROW (block → block stays block)", () => {
    const schema = c.object({
      severity: c.enum(["block", "warn", "off"]).floor(),
    });
    const result = merge(
      [
        { id: "fed", value: { severity: "block" } },
        { id: "dist", value: { severity: "block" } },
      ],
      schema,
    );
    expect(result.value).toEqual({ severity: "block" });
  });

  it("higher layer CANNOT loosen a floor (off rejected when fed says block)", () => {
    const schema = c.object({
      severity: c.enum(["block", "warn", "off"]).floor(),
    });
    const result = merge(
      [
        { id: "fed", value: { severity: "block" } },
        { id: "dist", value: { severity: "off" } },
      ],
      schema,
    );
    
    expect(result.value).toEqual({ severity: "block" });
    expect(result.provenance.get(".severity")).toBe("fed");
  });

  it("higher layer attempting to narrow further than floor is accepted", () => {

    const schema = c.object({
      severity: c.enum(["block", "warn", "off"]).floor(),
    });
    const result = merge(
      [
        { id: "fed", value: { severity: "warn" } },
        { id: "dist", value: { severity: "block" } },
      ],
      schema,
    );
    expect(result.value).toEqual({ severity: "block" });
    expect(result.provenance.get(".severity")).toBe("dist");
  });

  it("non-floor enum lets higher layer override freely (loose or tight)", () => {
    const schema = c.object({
      color: c.enum(["red", "green", "blue"]),
    });
    const result = merge(
      [
        { id: "low", value: { color: "red" } },
        { id: "high", value: { color: "blue" } },
      ],
      schema,
    );
    expect(result.value).toEqual({ color: "blue" });
  });
});

describe("merger — number floor enforcement (regression: floor was enum-only)", () => {
  it("higher layer CANNOT loosen a number floor (district 90 rejected when fed says 60)", () => {
    // The legal-floor bug: an IEP deadline `days` is c.number().floor();
    // a district overlay loosening 60→90 days must NOT win.
    const schema = c.object({ days: c.number().floor() });
    const result = merge(
      [
        { id: "fed", value: { days: 60 } },
        { id: "dist", value: { days: 90 } },
      ],
      schema,
    );
    expect(result.value).toEqual({ days: 60 });
    expect(result.provenance.get(".days")).toBe("fed");
  });

  it("higher layer CAN tighten a number floor (state 45 accepted over fed 60)", () => {
    const schema = c.object({ days: c.number().floor() });
    const result = merge(
      [
        { id: "fed", value: { days: 60 } },
        { id: "state", value: { days: 45 } },
      ],
      schema,
    );
    expect(result.value).toEqual({ days: 45 });
    expect(result.provenance.get(".days")).toBe("state");
  });

  it("enforces the number floor on a field NESTED in a keyed-list item (the real `days` shape)", () => {
    const Timeline = c.object({
      id: c.string().identity(),
      days: c.number().floor(),
    });
    const schema = c.object({ timelines: c.list(Timeline).merge("keyed") });
    const result = merge(
      [
        { id: "fed", value: { timelines: [{ id: "initial_eval", days: 60 }] } },
        { id: "dist", value: { timelines: [{ id: "initial_eval", days: 90 }] } },
      ],
      schema,
    );
    expect(result.value).toEqual({
      timelines: [{ id: "initial_eval", days: 60 }],
    });
  });

  it("THROWS on a .floor() of an unorderable type rather than silently last-write-wins", () => {
    const schema = c.object({ name: c.string().floor() });
    expect(() =>
      merge(
        [
          { id: "fed", value: { name: "a" } },
          { id: "dist", value: { name: "b" } },
        ],
        schema,
      ),
    ).toThrow(/\.floor\(\) is not supported on "string"/);
  });
});

describe("merger — list strategies", () => {
  it("strategy=replace: higher layer's list replaces lower's entirely", () => {
    const Item = c.object({ id: c.string().identity(), name: c.string() });
    const schema = c.object({ items: c.list(Item) }); 
    const result = merge(
      [
        { id: "low", value: { items: [{ id: "a", name: "A" }] } },
        {
          id: "high",
          value: { items: [{ id: "b", name: "B" }, { id: "c", name: "C" }] },
        },
      ],
      schema,
    );
    expect(result.value).toEqual({
      items: [
        { id: "b", name: "B" },
        { id: "c", name: "C" },
      ],
    });
  });

  it("strategy=keyed: items merged by identity across layers", () => {
    const Item = c.object({ id: c.string().identity(), name: c.string() });
    const schema = c.object({ items: c.list(Item).merge("keyed") });
    const result = merge(
      [
        {
          id: "low",
          value: {
            items: [
              { id: "a", name: "A-low" },
              { id: "b", name: "B-low" },
            ],
          },
        },
        {
          id: "high",
          value: {
            items: [
              { id: "b", name: "B-high" }, 
              { id: "c", name: "C-high" }, 
            ],
          },
        },
      ],
      schema,
    );
    const items = (result.value as { items: { id: string; name: string }[] })
      .items;
    expect(items).toHaveLength(3);
    const byId = Object.fromEntries(items.map((i) => [i.id, i.name]));
    expect(byId).toEqual({
      a: "A-low",
      b: "B-high",
      c: "C-high",
    });
  });

  it("strategy=union: concat + dedupe by identity, scalars by value", () => {
    const Tag = c.object({ id: c.string().identity(), label: c.string() });
    const schema = c.object({ tags: c.list(Tag).merge("union") });
    const result = merge(
      [
        {
          id: "low",
          value: {
            tags: [
              { id: "a", label: "A" },
              { id: "b", label: "B" },
            ],
          },
        },
        {
          id: "high",
          value: {
            tags: [
              { id: "b", label: "B-IGNORED" }, 
              { id: "c", label: "C" },
            ],
          },
        },
      ],
      schema,
    );
    const tags = (result.value as { tags: { id: string; label: string }[] })
      .tags;
    expect(tags.map((t) => t.id)).toEqual(["a", "b", "c"]);
    
    expect(tags.find((t) => t.id === "b")?.label).toBe("B");
  });

  it("strategy=union on scalar list dedupes by value", () => {
    const schema = c.object({ tags: c.list(c.string()).merge("union") });
    const result = merge(
      [
        { id: "low", value: { tags: ["a", "b"] } },
        { id: "high", value: { tags: ["b", "c"] } },
      ],
      schema,
    );
    expect(result.value).toEqual({ tags: ["a", "b", "c"] });
  });

  it("strategy=ops is rejected by the merger (list ops live in the Mutator, not here)", () => {
    const Item = c.object({ id: c.string().identity() });
    const schema = c.object({ items: c.list(Item).merge("ops") });
    expect(() =>
      merge([{ id: "x", value: { items: [] } }], schema),
    ).toThrow(/not implemented here/);
  });
});

describe("merger — provenance", () => {
  it("records per-leaf provenance for object fields", () => {
    const schema = c.object({
      a: c.string(),
      b: c.string(),
      c: c.object({ inner: c.string() }),
    });
    const result = merge(
      [
        { id: "L1", value: { a: "1", c: { inner: "i1" } } },
        { id: "L2", value: { b: "2" } },
        { id: "L3", value: { c: { inner: "i3" } } },
      ],
      schema,
    );
    expect(result.provenance.get(".a")).toBe("L1");
    expect(result.provenance.get(".b")).toBe("L2");
    expect(result.provenance.get(".c.inner")).toBe("L3");
  });

  it("records provenance per item FIELD in a keyed list (post-D-0012)", () => {

    
    const Item = c.object({ id: c.string().identity(), v: c.string() });
    const schema = c.object({ items: c.list(Item).merge("keyed") });
    const result = merge(
      [
        { id: "L1", value: { items: [{ id: "a", v: "low" }] } },
        { id: "L2", value: { items: [{ id: "b", v: "mid" }] } },
        {
          id: "L3",
          value: {
            items: [
              { id: "a", v: "L3-a" },
              { id: "c", v: "L3-c" },
            ],
          },
        },
      ],
      schema,
    );
    const items = (result.value as { items: { id: string; v: string }[] })
      .items;
    expect(items.map((i) => i.id)).toEqual(["a", "b", "c"]);
    
    expect(result.provenance.get(".items[0].v")).toBe("L3");
    
    expect(result.provenance.get(".items[1].v")).toBe("L2");
    
    expect(result.provenance.get(".items[2].v")).toBe("L3");
  });
});

describe("merger — edge cases", () => {
  it("empty layers returns empty object", () => {
    const schema = c.object({ name: c.string().optional() });
    const result = merge([], schema);
    expect(result.value).toEqual({});
    expect(result.provenance.size).toBe(0);
  });

  it("undefined-in-all-layers leaves field absent", () => {
    const schema = c.object({
      name: c.string(),
      maybe: c.string().optional(),
    });
    const result = merge(
      [
        { id: "L1", value: { name: "x" } },
        { id: "L2", value: { name: "y" } },
      ],
      schema,
    );
    expect(result.value).toEqual({ name: "y" });
    expect(result.provenance.has(".maybe")).toBe(false);
  });
});

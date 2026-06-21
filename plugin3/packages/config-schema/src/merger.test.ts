import { describe, it, expect } from "vitest";
import { c } from "./schema.js";
import { merge, type Layer } from "./merger.js";

// Layers are lowest-authority first: [federal, state, district].
const ID = (id: string, value: unknown): Layer => ({ id, value });

describe("merger — last-write-wins + floor enforcement + provenance", () => {
  it("plain scalars: the highest layer wins, provenance names it", () => {
    const S = c.object({ port: c.number() });
    const r = merge([ID("federal", { port: 1 }), ID("district", { port: 2 })], S);
    expect(r.value).toEqual({ port: 2 });
    expect(r.provenance.get(".port")).toBe("district");
  });

  it("number floor: a higher layer may LOWER (tighten) but never RAISE (loosen)", () => {
    const S = c.object({ days: c.number().floor() });
    // tighten 30 → 20 (accepted)
    const tight = merge([ID("federal", { days: 30 }), ID("district", { days: 20 })], S);
    expect(tight.value).toEqual({ days: 20 });
    expect(tight.provenance.get(".days")).toBe("district");
    // loosen 30 → 45 (REJECTED — the federal floor holds)
    const loose = merge([ID("federal", { days: 30 }), ID("district", { days: 45 })], S);
    expect(loose.value).toEqual({ days: 30 });
    expect(loose.provenance.get(".days")).toBe("federal");
  });

  it("enum floor: a higher layer may move to a stricter (lower-index) value, not a looser one", () => {
    const S = c.object({ sev: c.enum(["block", "warn", "off"]).floor() });
    // warn(1) → block(0): tighten, accepted
    expect(merge([ID("federal", { sev: "warn" }), ID("district", { sev: "block" })], S).value).toEqual({
      sev: "block",
    });
    // block(0) → off(2): loosen, REJECTED
    const loose = merge([ID("federal", { sev: "block" }), ID("district", { sev: "off" })], S);
    expect(loose.value).toEqual({ sev: "block" });
    expect(loose.provenance.get(".sev")).toBe("federal");
  });

  it("a .floor() on an unorderable type (string) throws rather than silently LWW", () => {
    const S = c.object({ name: c.string().floor() });
    expect(() => merge([ID("federal", { name: "a" }), ID("district", { name: "b" })], S)).toThrow(
      /floor\(\) is not supported on "string"/,
    );
  });

  it("keyed list: items merge by identity and a nested floor field is enforced per item", () => {
    const S = c.object({
      timelines: c
        .list(c.object({ id: c.string().identity(), days: c.number().floor() }))
        .merge("keyed"),
    });
    const federal = ID("federal", { timelines: [{ id: "eval", days: 60 }] });
    const tighten = ID("district", { timelines: [{ id: "eval", days: 45 }] });
    const loosen = ID("district", { timelines: [{ id: "eval", days: 90 }] });
    expect(merge([federal, tighten], S).value).toEqual({ timelines: [{ id: "eval", days: 45 }] });
    expect(merge([federal, loosen], S).value).toEqual({ timelines: [{ id: "eval", days: 60 }] });
  });

  it("keyed list: a new item in a higher layer is appended", () => {
    const S = c.object({
      items: c.list(c.object({ id: c.string().identity(), v: c.number() })).merge("keyed"),
    });
    const r = merge(
      [ID("federal", { items: [{ id: "a", v: 1 }] }), ID("district", { items: [{ id: "b", v: 2 }] })],
      S,
    );
    expect(r.value).toEqual({ items: [{ id: "a", v: 1 }, { id: "b", v: 2 }] });
  });

  it("defaults fill leaves no layer provided (defaults are the lowest-priority layer)", () => {
    const S = c.object({ a: c.number().default(99), b: c.string() });
    const r = merge([ID("federal", { b: "x" })], S);
    expect(r.value).toEqual({ a: 99, b: "x" });
  });
});

// Regression tests for the correctness red-team findings (F1–F6).
describe("merger — red-team regressions", () => {
  it("F1: a defaulted .floor() number is anchored to its default — an overlay can't loosen past it", () => {
    const S = c.object({ maxHits: c.number().default(100).floor() });
    const loose = merge([ID("district", { maxHits: 100000 })], S);
    expect(loose.value).toEqual({ maxHits: 100 }); // raise rejected → default floor holds
    expect(loose.provenance.get(".maxHits")).toBe("default");
    expect(merge([ID("district", { maxHits: 5 })], S).value).toEqual({ maxHits: 5 }); // lower allowed
  });

  it("F1: a defaulted enum .floor() can't be loosened by an overlay either", () => {
    const S = c.object({ sev: c.enum(["block", "warn", "off"]).default("block").floor() });
    expect(merge([ID("district", { sev: "off" })], S).value).toEqual({ sev: "block" });
  });

  it("F2: number floor fails CLOSED on a malformed baseline — rejects the loosen, surfaces the bad value", () => {
    const S = c.object({ days: c.number().floor() });
    // federal mistyped as a string; the loosening 9999 is REJECTED (the bad "30"
    // is kept), which validate() then flags — it does NOT silently become 9999.
    expect(() => merge([ID("federal", { days: "30" }), ID("district", { days: 9999 })], S)).toThrow(
      /expected number/,
    );
    // A legitimate tightening with a valid baseline still succeeds — F2 rejects
    // only the unverifiable case, not all mixed comparisons.
    expect(merge([ID("federal", { days: 30 }), ID("district", { days: 10 })], S).value).toEqual({ days: 10 });
  });

  it("F2: enum floor fails CLOSED when the baseline isn't a valid member; valid tightening still works", () => {
    const S = c.object({ sev: c.enum(["block", "warn", "off"]).floor() });
    expect(() => merge([ID("federal", { sev: "BOGUS" }), ID("district", { sev: "off" })], S)).toThrow(
      /expected one of/,
    );
    expect(merge([ID("federal", { sev: "warn" }), ID("district", { sev: "block" })], S).value).toEqual({
      sev: "block",
    });
  });

  it("F3: a list .default() survives the merge when absent in every real layer", () => {
    const S = c.object({ greetings: c.list(c.string()).default(["G"]) });
    expect(merge([ID("base", {})], S).value).toEqual({ greetings: ["G"] });
  });

  it("F4: a null layer value (empty YAML key) is treated as absent → the default applies", () => {
    const S = c.object({ banner: c.string().default("Welcome") });
    expect(merge([ID("base", { banner: null })], S).value).toEqual({ banner: "Welcome" });
  });

  it("F6: .floor() on a list throws (no protective direction) rather than silently LWW", () => {
    const S = c.object({ xs: c.list(c.string()).floor() });
    expect(() => merge([ID("a", { xs: ["x"] }), ID("b", { xs: ["y"] })], S)).toThrow(
      /floor\(\) is not supported on "list"/,
    );
  });
});

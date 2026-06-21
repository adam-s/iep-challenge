import { describe, it, expect } from "vitest";
import { c, SchemaError, type Infer } from "./schema.js";

describe("c schema — validation + config-tuned defaults", () => {
  it("infers the static type and validates a well-formed object", () => {
    const S = c.object({
      name: c.string(),
      hits: c.number().default(0),
      on: c.boolean().optional(),
    });
    type T = Infer<typeof S>;
    const v: T = S.validate({ name: "x", hits: 5, on: true });
    expect(v).toEqual({ name: "x", hits: 5, on: true });
  });

  it("fills a scalar default when the value is missing (regardless of optional)", () => {
    const S = c.object({ greeting: c.string().default("Hi") });
    expect(S.validate({})).toEqual({ greeting: "Hi" });
    expect(S.validate({ greeting: "Yo" })).toEqual({ greeting: "Yo" });
  });

  it("a REQUIRED but absent object validates as {} so nested defaults fill in", () => {
    const S = c.object({
      sub: c.object({ a: c.number().default(7), b: c.string().default("z") }),
    });
    expect(S.validate({})).toEqual({ sub: { a: 7, b: "z" } });
  });

  it("an OPTIONAL absent object stays undefined (no nested defaults)", () => {
    const S = c.object({ sub: c.object({ a: c.number().default(7) }).optional() });
    expect(S.validate({})).toEqual({ sub: undefined });
  });

  it("a required leaf that is absent throws with a path", () => {
    const S = c.object({ sub: c.object({ a: c.number() }) });
    expect(() => S.validate({})).toThrow(SchemaError);
    expect(() => S.validate({})).toThrow(/\.sub\.a/);
  });

  it("enforces enum membership and number bounds", () => {
    const S = c.object({
      sev: c.enum(["block", "warn", "off"]),
      n: c.number().gte(1).lte(10),
    });
    expect(() => S.validate({ sev: "nope", n: 5 })).toThrow(/expected one of/);
    expect(() => S.validate({ sev: "warn", n: 99 })).toThrow(/> max 10/);
  });

  it("describe() carries floor + visibility metadata for the merger/projector", () => {
    const node = c.number().default(30).floor();
    const banner = c.string().frontend();
    expect(node.describe().bindingness).toBe("floor");
    expect(banner.describe().visibility).toBe("frontend");
  });
});

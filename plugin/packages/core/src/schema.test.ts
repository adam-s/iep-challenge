import { describe, expect, it } from "vitest";
import { c, type Infer } from "./schema.js";

describe("c.string", () => {
  it("validates a string", () => {
    expect(c.string().validate("hello")).toBe("hello");
  });

  it("rejects non-string", () => {
    expect(() => c.string().validate(42)).toThrow(/expected string/);
    expect(() => c.string().validate(null)).toThrow(/expected string/);
  });

  it("respects .minLen / .maxLen", () => {
    expect(() => c.string().minLen(3).validate("hi")).toThrow(/min 3/);
    expect(() => c.string().maxLen(2).validate("hello")).toThrow(/max 2/);
    expect(c.string().minLen(2).maxLen(5).validate("abc")).toBe("abc");
  });

  it("respects .regex", () => {
    const slug = c.string().regex(/^[a-z]+$/);
    expect(slug.validate("hello")).toBe("hello");
    expect(() => slug.validate("Hello")).toThrow(/does not match/);
  });

  it("optional returns undefined for missing input (no silent typed-zero)", () => {
    expect(c.string().optional().validate(undefined)).toBeUndefined();
  });

  it("optional + .default returns the default for undefined input", () => {
    expect(c.string().optional().default("def").validate(undefined)).toBe(
      "def",
    );
  });

  it(".optional() preserves StringBuilder-specific methods (e.g. .minLen)", () => {
    // Pre-fix this was broken: .optional() returned Builder<T|undefined>
    // and you couldn't chain .minLen() after. Should now compile + work.
    const s = c.string().optional().minLen(3).maxLen(10);
    expect(s.validate("hello")).toBe("hello");
    expect(() => s.validate("hi")).toThrow(/min 3/);
  });

  it(".identity marks the field in meta", () => {
    expect(c.string().identity().meta.identity).toBe(true);
  });

  it(".label and .description propagate to describe()", () => {
    const desc = c
      .string()
      .label("Name")
      .description("the person's full name")
      .describe();
    expect(desc.kind).toBe("string");
    expect(desc.label).toBe("Name");
    expect(desc.description).toBe("the person's full name");
  });

  it(".floor sets bindingness", () => {
    expect(c.string().floor().meta.bindingness).toBe("floor");
    expect(c.string().preference().meta.bindingness).toBe("preference");
  });
});

describe("c.number", () => {
  it("validates a number", () => {
    expect(c.number().validate(42)).toBe(42);
  });

  it("rejects non-number / NaN", () => {
    expect(() => c.number().validate("42")).toThrow(/expected number/);
    expect(() => c.number().validate(Number.NaN)).toThrow(/expected number/);
  });

  it("respects .gte / .lte", () => {
    expect(() => c.number().gte(10).validate(5)).toThrow(/min 10/);
    expect(() => c.number().lte(10).validate(15)).toThrow(/max 10/);
    expect(c.number().gte(0).lte(100).validate(50)).toBe(50);
  });
});

describe("c.boolean", () => {
  it("validates true/false", () => {
    expect(c.boolean().validate(true)).toBe(true);
    expect(c.boolean().validate(false)).toBe(false);
  });

  it("rejects non-boolean", () => {
    expect(() => c.boolean().validate("true")).toThrow(/expected boolean/);
    expect(() => c.boolean().validate(1)).toThrow(/expected boolean/);
  });

  it("optional returns undefined for missing input", () => {
    expect(c.boolean().optional().validate(undefined)).toBeUndefined();
  });

  it("optional + .default returns the default", () => {
    expect(c.boolean().optional().default(true).validate(undefined)).toBe(
      true,
    );
  });
});

describe("c.enum", () => {
  it("accepts enum values", () => {
    const sev = c.enum(["block", "warn", "off"]);
    expect(sev.validate("block")).toBe("block");
    expect(sev.validate("warn")).toBe("warn");
  });

  it("rejects non-enum value", () => {
    const sev = c.enum(["block", "warn", "off"]);
    expect(() => sev.validate("loud")).toThrow(/expected one of/);
  });

  it("descriptor carries enumValues", () => {
    const sev = c.enum(["block", "warn", "off"]);
    expect(sev.describe().enumValues).toEqual(["block", "warn", "off"]);
  });

  it("default returns the chosen default when input is undefined + optional", () => {
    const sev = c.enum(["block", "warn", "off"]).optional().default("warn");
    expect(sev.validate(undefined)).toBe("warn");
  });
});

describe("c.object", () => {
  it("validates an object with typed fields", () => {
    const Gate = c.object({
      obl_id: c.string(),
      severity: c.enum(["block", "warn", "off"]),
    });
    const v = Gate.validate({ obl_id: "OBL-007", severity: "warn" });
    expect(v).toEqual({ obl_id: "OBL-007", severity: "warn" });
  });

  it("rejects non-object", () => {
    const G = c.object({ x: c.string() });
    expect(() => G.validate(42)).toThrow(/expected object/);
    expect(() => G.validate([])).toThrow(/expected object/);
  });

  it("error message includes the field path", () => {
    const G = c.object({ nested: c.object({ value: c.number() }) });
    expect(() => G.validate({ nested: { value: "bad" } })).toThrow(
      /\.nested\.value/,
    );
  });

  it("descriptor carries the field tree", () => {
    const Gate = c.object({
      obl_id: c.string().identity().label("OBL ID"),
      severity: c.enum(["block", "warn", "off"]).floor(),
    });
    const desc = Gate.describe();
    expect(desc.kind).toBe("object");
    expect(desc.fields?.["obl_id"]?.kind).toBe("string");
    expect(desc.fields?.["obl_id"]?.label).toBe("OBL ID");
    expect(desc.fields?.["obl_id"]?.identity).toBe(true);
    expect(desc.fields?.["severity"]?.kind).toBe("enum");
    expect(desc.fields?.["severity"]?.enumValues).toEqual([
      "block",
      "warn",
      "off",
    ]);
  });
});

describe("c.list", () => {
  it("validates an array of items", () => {
    const tags = c.list(c.string());
    expect(tags.validate(["a", "b", "c"])).toEqual(["a", "b", "c"]);
  });

  it("rejects non-array", () => {
    expect(() => c.list(c.string()).validate("nope")).toThrow(/expected array/);
  });

  it("error message includes the item index", () => {
    const nums = c.list(c.number());
    expect(() => nums.validate([1, "bad", 3])).toThrow(/\[1\]/);
  });

  it("merge strategy lands on the descriptor", () => {
    const items = c.list(c.string()).merge("keyed");
    expect(items.describe().mergeStrategy).toBe("keyed");
  });

  it("orderable lands on the descriptor", () => {
    expect(c.list(c.string()).orderable().describe().orderable).toBe(true);
  });

  it("detects identityField from item schema", () => {
    const Gate = c.object({
      obl_id: c.string().identity(),
      severity: c.string(),
    });
    const Gates = c.list(Gate);
    expect(Gates.describe().identityField).toBe("obl_id");
  });

  it("no identityField when item is scalar", () => {
    expect(c.list(c.string()).describe().identityField).toBeUndefined();
  });
});

describe("Infer<>", () => {
  it("infers the TS type from a schema (compile-time check)", () => {
    const Gate = c.object({
      obl_id: c.string(),
      severity: c.enum(["block", "warn", "off"] as const),
      retries: c.number().optional(),
    });
    type Gate = Infer<typeof Gate>;
    const g: Gate = {
      obl_id: "OBL-001",
      severity: "block",
      retries: 3,
    };
    expect(g.obl_id).toBe("OBL-001");
  });
});

describe("end-to-end realistic schema", () => {
  it("validates and describes a representative plugin section", () => {
    const Gate = c.object({
      obl_id: c.string().identity().label("OBL ID"),
      severity: c
        .enum(["block", "warn", "off"])
        .default("block")
        .floor()
        .label("Severity"),
      citation: c.string().optional().widget("textarea"),
    });
    const Gates = c.list(Gate).merge("keyed").orderable();

    // validate
    const v = Gates.validate([
      {
        obl_id: "OBL-007",
        severity: "warn",
        citation: "34 CFR §300.503",
      },
      { obl_id: "OBL-008", severity: "block" },
    ]);
    expect(v).toHaveLength(2);
    expect(v[0]?.severity).toBe("warn");
    // optional without default → undefined (not silent typed zero)
    expect(v[1]?.citation).toBeUndefined();

    // describe
    const desc = Gates.describe();
    expect(desc.kind).toBe("list");
    expect(desc.mergeStrategy).toBe("keyed");
    expect(desc.orderable).toBe(true);
    expect(desc.identityField).toBe("obl_id");
    expect(desc.itemDescriptor?.kind).toBe("object");
    expect(desc.itemDescriptor?.fields?.["severity"]?.defaultValue).toBe(
      "block",
    );
  });
});

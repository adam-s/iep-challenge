import { describe, it, expect } from "vitest";
import { c } from "./schema.js";
import { toJsonSchema } from "./jsonSchema.js";

describe("toJsonSchema — for YAML editor tooling", () => {
  it("emits types, defaults, required, and x-floor / x-visibility custom keywords", () => {
    const S = c.object({
      greetings: c.list(c.string()).default(["Hi"]),
      maxHits: c.number().default(100).floor(),
      banner: c.string().optional().frontend(),
      name: c.string(),
    });
    const js = toJsonSchema(S);
    expect(js["type"]).toBe("object");
    expect(js["additionalProperties"]).toBe(false);
    // only truly-required (no default, not optional) fields are required
    expect(js["required"]).toEqual(["name"]);
    const props = js["properties"] as Record<string, Record<string, unknown>>;
    expect(props["greetings"]).toMatchObject({ type: "array", default: ["Hi"] });
    expect(props["maxHits"]).toMatchObject({ type: "number", default: 100, "x-floor": true });
    expect(props["banner"]).toMatchObject({ type: "string", "x-visibility": "frontend" });
  });
});

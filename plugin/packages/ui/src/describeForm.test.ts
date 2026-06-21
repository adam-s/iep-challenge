import { describe, expect, it } from "vitest";
import { c, type FormDescriptor } from "@plugin/core";
import { describeForm, walkDescriptor } from "./describeForm.js";

describe("describeForm", () => {
  it("returns the same descriptor object as schema.describe() (memoized identity)", () => {
    const schema = c.object({ x: c.string() });
    expect(describeForm(schema)).toBe(schema.describe());
  });

  it("produces a descriptor with the expected shape for an object schema", () => {
    const schema = c.object({
      id: c.string().identity(),
      severity: c.enum(["block", "warn", "off"]).floor(),
    });
    const desc = describeForm(schema);
    expect(desc.kind).toBe("object");
    expect(desc.fields?.["id"]?.identity).toBe(true);
    expect(desc.fields?.["severity"]?.bindingness).toBe("floor");
    expect(desc.fields?.["severity"]?.enumValues).toEqual([
      "block",
      "warn",
      "off",
    ]);
  });

  it("describes a list schema with mergeStrategy + identityField propagated", () => {
    const Item = c.object({ id: c.string().identity(), name: c.string() });
    const schema = c.list(Item).merge("keyed").orderable();
    const desc = describeForm(schema);
    expect(desc.kind).toBe("list");
    expect(desc.mergeStrategy).toBe("keyed");
    expect(desc.orderable).toBe(true);
    expect(desc.identityField).toBe("id");
  });
});

describe("walkDescriptor", () => {
  it("visits the root + every object field + list item shape", () => {
    const Item = c.object({ id: c.string().identity(), v: c.number() });
    const schema = c.object({
      meta: c.object({ name: c.string() }),
      items: c.list(Item),
    });
    const visited: string[] = [];
    walkDescriptor(describeForm(schema), (_, path) => {
      visited.push(path.join("."));
    });
    expect(visited).toContain(""); // root
    expect(visited).toContain("meta");
    expect(visited).toContain("meta.name");
    expect(visited).toContain("items");
    expect(visited).toContain("items.[]"); // item shape
    expect(visited).toContain("items.[].id");
    expect(visited).toContain("items.[].v");
  });

  it("returning false from visit skips descent into that node's children", () => {
    const schema = c.object({
      visible: c.object({ x: c.string() }),
      hidden: c.object({ y: c.string() }),
    });
    const visited: string[] = [];
    walkDescriptor(describeForm(schema), (_, path) => {
      visited.push(path.join("."));
      if (path[0] === "hidden") return false;
      return true;
    });
    expect(visited).toContain("visible.x");
    expect(visited).not.toContain("hidden.y");
  });

  it("snapshots the descriptor for a representative schema", () => {
    const Gate = c.object({
      id: c.string().identity().label("OBL ID"),
      severity: c
        .enum(["block", "warn", "off"])
        .default("block")
        .floor()
        .label("Severity"),
      citation: c.string().optional().widget("textarea"),
    });
    const schema = c.list(Gate).merge("keyed").orderable().label("Gates");
    const desc: FormDescriptor = describeForm(schema);
    expect(desc).toMatchSnapshot();
  });
});

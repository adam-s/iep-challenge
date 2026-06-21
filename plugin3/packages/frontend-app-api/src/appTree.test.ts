import { describe, it, expect } from "vitest";
import {
  createExtension,
  createExtensionDataRef,
  createExtensionInput,
  type AnyExtensionDefinition,
  type ApiHolder,
} from "@keystone/frontend-plugin-api";
import { buildAppTree, instantiateAppTree, makeSpec, type AppNodeSpec } from "./appTree.js";

const num = createExtensionDataRef<number>().with({ id: "test.num" });
const noApis: ApiHolder = { get: () => undefined };

function rootExt(inputCfg?: { singleton?: boolean; optional?: boolean }) {
  return createExtension({
    attachTo: { id: "root", input: "self" },
    inputs: { items: createExtensionInput([num], inputCfg) },
    output: [num],
    factory(ctx) {
      const total = (ctx.inputs.items as ReadonlyArray<{ get: (r: typeof num) => number | undefined }>)
        ? sum(ctx)
        : 0;
      return [num.with(total)];
    },
  });
}

function sum(ctx: { inputs: { items: unknown } }): number {
  const items = ctx.inputs.items;
  if (Array.isArray(items)) {
    return items.reduce((acc, c) => acc + ((c.get(num) as number | undefined) ?? 0), 0);
  }
  if (items && typeof items === "object") {
    return ((items as { get: (r: typeof num) => number | undefined }).get(num) ?? 0);
  }
  return 0;
}

function childExt(name: string, value: number): AnyExtensionDefinition {
  return createExtension({
    name,
    attachTo: { id: "root", input: "items" },
    output: [num],
    factory: () => [num.with(value)],
  });
}

function specs(...s: AppNodeSpec[]): AppNodeSpec[] {
  return s;
}

describe("buildAppTree + instantiateAppTree", () => {
  it("aggregates child outputs into the parent factory", () => {
    const tree = buildAppTree(
      specs(
        makeSpec(rootExt(), "root", {}),
        makeSpec(childExt("a", 2), "plug", {}),
        makeSpec(childExt("b", 3), "plug", {}),
      ),
    );
    const root = instantiateAppTree(tree, noApis);
    expect(root.get(num)).toBe(5);
    expect(tree.nodes.has("plug/a")).toBe(true);
  });

  it("errors when no root extension is present", () => {
    expect(() => buildAppTree(specs(makeSpec(childExt("a", 1), "plug", {})))).toThrow(/no "root"/);
  });

  it("errors when a child attaches to a missing parent", () => {
    const orphan = createExtension({
      name: "x",
      attachTo: { id: "ghost", input: "items" },
      output: [num],
      factory: () => [num.with(1)],
    });
    expect(() =>
      buildAppTree(specs(makeSpec(rootExt(), "root", {}), makeSpec(orphan, "plug", {}))),
    ).toThrow(/not present/);
  });

  it("errors when a child attaches to an undeclared input", () => {
    const bad = createExtension({
      name: "x",
      attachTo: { id: "root", input: "nope" },
      output: [num],
      factory: () => [num.with(1)],
    });
    expect(() =>
      buildAppTree(specs(makeSpec(rootExt(), "root", {}), makeSpec(bad, "plug", {}))),
    ).toThrow(/declares no such input/);
  });

  it("enforces singleton inputs", () => {
    const tree = buildAppTree(
      specs(
        makeSpec(rootExt({ singleton: true }), "root", {}),
        makeSpec(childExt("a", 1), "plug", {}),
        makeSpec(childExt("b", 2), "plug", {}),
      ),
    );
    expect(() => instantiateAppTree(tree, noApis)).toThrow(/singleton but 2/);
  });

  it("errors when a required singleton input is empty", () => {
    const tree = buildAppTree(specs(makeSpec(rootExt({ singleton: true }), "root", {})));
    expect(() => instantiateAppTree(tree, noApis)).toThrow(/required singleton input/);
  });

  it("errors when a factory omits a required output", () => {
    const broken = createExtension({
      name: "broken",
      attachTo: { id: "root", input: "items" },
      output: [num],
      factory: () => [],
    });
    const tree = buildAppTree(
      specs(makeSpec(rootExt(), "root", {}), makeSpec(broken, "plug", {})),
    );
    expect(() => instantiateAppTree(tree, noApis)).toThrow(/required output/);
  });

  it("skips disabled extensions", () => {
    const disabled = { ...makeSpec(childExt("a", 9), "plug", {}), disabled: true };
    const tree = buildAppTree(specs(makeSpec(rootExt(), "root", {}), disabled));
    expect(instantiateAppTree(tree, noApis).get(num)).toBe(0);
    expect(tree.nodes.has("plug/a")).toBe(false);
  });
});

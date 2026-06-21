import { describe, expect, it } from "vitest";
import {
  createExtension,
  createExtensionDataRef,
  createExtensionInput,
} from "@plugin/core";
import { ExtensionRegistry } from "./extensionRegistry.js";

const textRef = createExtensionDataRef<string>({ id: "test.text" });

describe("ExtensionRegistry — basic resolution", () => {
  it("resolves a single root-attached extension", () => {
    const r = new ExtensionRegistry();
    r.registerFromPlugin("p", [
      createExtension({
        name: "leaf",
        attachTo: { id: "app/root", input: "children" },
        output: [textRef],
        factory: () => [textRef.with("hello")],
      }),
    ]);
    r.resolve();
    const resolved = r.get("p/leaf");
    expect(resolved?.outputs.get(textRef.id)).toBe("hello");
  });

  it("childrenOf returns every child's data for one input slot", () => {
    const r = new ExtensionRegistry();
    r.registerFromPlugin("p1", [
      createExtension({
        name: "a",
        attachTo: { id: "app/root", input: "children" },
        output: [textRef],
        factory: () => [textRef.with("a")],
      }),
    ]);
    r.registerFromPlugin("p2", [
      createExtension({
        name: "b",
        attachTo: { id: "app/root", input: "children" },
        output: [textRef],
        factory: () => [textRef.with("b")],
      }),
    ]);
    const values = r.childrenOf("app/root", "children", textRef);
    expect([...values].sort()).toEqual(["a", "b"]);
  });
});

describe("ExtensionRegistry — singleton + non-singleton inputs", () => {
  const layoutRef = createExtensionDataRef<{ kind: string }>({
    id: "test.layout",
  });

  it("singleton input gets the child's value via inputs.X.get(ref)", () => {
    const r = new ExtensionRegistry();
    r.registerRoot(
      createExtension({
        kind: "layout",
        name: "shell",
        attachTo: { id: "app/root", input: "children" },
        inputs: {
          nav: createExtensionInput({
            extensionData: [textRef],
            singleton: true,
          }),
        },
        output: [layoutRef],
        factory(ctx) {
          const nav = ctx.inputs["nav"];
          if (nav === undefined || "children" in nav) {
            throw new Error("expected singleton resolved value");
          }
          return [layoutRef.with({ kind: nav.get(textRef) })];
        },
      }),
    );
    r.registerFromPlugin("p", [
      createExtension({
        name: "nav",
        attachTo: { id: "layout:core/shell", input: "nav" },
        output: [textRef],
        factory: () => [textRef.with("the-nav")],
      }),
    ]);
    r.resolve();
    const shell = r.get("layout:core/shell");
    expect(shell?.outputs.get(layoutRef.id)).toEqual({ kind: "the-nav" });
  });

  it("non-singleton input gets a children array view", () => {
    const r = new ExtensionRegistry();
    const concatRef = createExtensionDataRef<string>({ id: "test.concat" });
    r.registerRoot(
      createExtension({
        kind: "collector",
        name: "list",
        attachTo: { id: "app/root", input: "children" },
        inputs: {
          items: createExtensionInput({ extensionData: [textRef] }),
        },
        output: [concatRef],
        factory(ctx) {
          const items = ctx.inputs["items"];
          if (items === undefined || !("children" in items)) {
            throw new Error("expected array-shaped resolved input");
          }
          return [concatRef.with(items.map(textRef).join("|"))];
        },
      }),
    );
    r.registerFromPlugin("p1", [
      createExtension({
        name: "x",
        attachTo: { id: "collector:core/list", input: "items" },
        output: [textRef],
        factory: () => [textRef.with("x")],
      }),
      createExtension({
        name: "y",
        attachTo: { id: "collector:core/list", input: "items" },
        output: [textRef],
        factory: () => [textRef.with("y")],
      }),
    ]);
    r.resolve();
    expect(
      r.get("collector:core/list")?.outputs.get(concatRef.id),
    ).toBe("x|y");
  });

  it("singleton input with no attachment throws when not optional", () => {
    const r = new ExtensionRegistry();
    r.registerRoot(
      createExtension({
        kind: "shell",
        name: "x",
        attachTo: { id: "app/root", input: "children" },
        inputs: {
          nav: createExtensionInput({
            extensionData: [textRef],
            singleton: true,
          }),
        },
        output: [textRef],
        factory: () => [textRef.with("ok")],
      }),
    );
    expect(() => r.resolve()).toThrowError(
      /required singleton input "shell:core\/x@nav"/,
    );
  });

  it("singleton input with no attachment + optional = undefined", () => {
    const r = new ExtensionRegistry();
    r.registerRoot(
      createExtension({
        kind: "shell",
        name: "x",
        attachTo: { id: "app/root", input: "children" },
        inputs: {
          nav: createExtensionInput({
            extensionData: [textRef],
            singleton: true,
            optional: true,
          }),
        },
        output: [textRef],
        factory(ctx) {
          expect(ctx.inputs["nav"]).toBeUndefined();
          return [textRef.with("ok")];
        },
      }),
    );
    expect(() => r.resolve()).not.toThrow();
  });

  it("singleton with two attachments throws", () => {
    const r = new ExtensionRegistry();
    r.registerRoot(
      createExtension({
        kind: "shell",
        name: "x",
        attachTo: { id: "app/root", input: "children" },
        inputs: {
          nav: createExtensionInput({
            extensionData: [textRef],
            singleton: true,
          }),
        },
        output: [textRef],
        factory: () => [textRef.with("ok")],
      }),
    );
    r.registerFromPlugin("p", [
      createExtension({
        name: "n1",
        attachTo: { id: "shell:core/x", input: "nav" },
        output: [textRef],
        factory: () => [textRef.with("a")],
      }),
      createExtension({
        name: "n2",
        attachTo: { id: "shell:core/x", input: "nav" },
        output: [textRef],
        factory: () => [textRef.with("b")],
      }),
    ]);
    expect(() => r.resolve()).toThrowError(/singleton input.*got 2/);
  });
});

describe("ExtensionRegistry — validation errors", () => {
  it("rejects an extension attaching to an unknown parent", () => {
    const r = new ExtensionRegistry();
    r.registerFromPlugin("p", [
      createExtension({
        name: "leaf",
        attachTo: { id: "ghost", input: "x" },
        output: [textRef],
        factory: () => [],
      }),
    ]);
    expect(() => r.resolve()).toThrowError(/unknown parent "ghost"/);
  });

  it("rejects attaching to an input the parent didn't declare", () => {
    const r = new ExtensionRegistry();
    r.registerRoot(
      createExtension({
        kind: "shell",
        name: "x",
        attachTo: { id: "app/root", input: "children" },
        output: [textRef],
        factory: () => [textRef.with("ok")],
      }),
    );
    r.registerFromPlugin("p", [
      createExtension({
        name: "y",
        attachTo: { id: "shell:core/x", input: "no-such-input" },
        output: [textRef],
        factory: () => [textRef.with("a")],
      }),
    ]);
    expect(() => r.resolve()).toThrowError(/has no input named "no-such-input"/);
  });

  it("rejects an extension emitting an undeclared data ref", () => {
    const r = new ExtensionRegistry();
    const otherRef = createExtensionDataRef<string>({ id: "other" });
    r.registerFromPlugin("p", [
      createExtension({
        name: "leaf",
        attachTo: { id: "app/root", input: "children" },
        output: [textRef],
        factory: () => [otherRef.with("oops")],
      }),
    ]);
    expect(() => r.resolve()).toThrowError(
      /emitted data ref "other" not declared/,
    );
  });

  it("rejects duplicate extension ids within a plugin", () => {
    const r = new ExtensionRegistry();
    expect(() =>
      r.registerFromPlugin("p", [
        createExtension({
          name: "x",
          attachTo: { id: "app/root", input: "children" },
          output: [textRef],
          factory: () => [],
        }),
        createExtension({
          name: "x",
          attachTo: { id: "app/root", input: "children" },
          output: [textRef],
          factory: () => [],
        }),
      ]),
    ).toThrowError(/duplicate extension id/);
  });

  it("skips disabled extensions", () => {
    const r = new ExtensionRegistry();
    r.registerFromPlugin("p", [
      createExtension({
        name: "off",
        attachTo: { id: "app/root", input: "children" },
        disabled: true,
        output: [textRef],
        factory: () => [textRef.with("nope")],
      }),
    ]);
    r.resolve();
    expect(r.ids()).toEqual([]);
  });
});

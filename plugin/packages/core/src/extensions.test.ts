import { describe, expect, it } from "vitest";
import {
  createExtension,
  createExtensionDataRef,
  createExtensionInput,
  extensionId,
} from "./extensions.js";

describe("createExtensionDataRef", () => {
  it("returns a frozen ref with id", () => {
    const ref = createExtensionDataRef<string>({ id: "x" });
    expect(ref.id).toBe("x");
    expect(Object.isFrozen(ref)).toBe(true);
  });

  it("ref.with(value) tuples ref + value", () => {
    const ref = createExtensionDataRef<number>({ id: "n" });
    const tuple = ref.with(42);
    expect(tuple.ref).toBe(ref);
    expect(tuple.value).toBe(42);
  });

  it("throws on missing id", () => {
    expect(() => createExtensionDataRef({ id: "" })).toThrowError(
      /id.*required/i,
    );
  });
});

describe("createExtensionInput", () => {
  it("defaults singleton + optional to false", () => {
    const ref = createExtensionDataRef<string>({ id: "x" });
    const input = createExtensionInput({ extensionData: [ref] });
    expect(input.singleton).toBe(false);
    expect(input.optional).toBe(false);
    expect(input.extensionData).toEqual([ref]);
  });

  it("respects explicit flags", () => {
    const ref = createExtensionDataRef<string>({ id: "x" });
    const input = createExtensionInput({
      extensionData: [ref],
      singleton: true,
      optional: true,
    });
    expect(input.singleton).toBe(true);
    expect(input.optional).toBe(true);
  });
});

describe("createExtension + extensionId", () => {
  const ref = createExtensionDataRef<string>({ id: "out" });

  it("constructs a frozen extension definition", () => {
    const ext = createExtension({
      kind: "page",
      name: "demo",
      attachTo: { id: "app/routes", input: "routes" },
      output: [ref],
      factory: () => [ref.with("hi")],
    });
    expect(ext.kind).toBe("page");
    expect(ext.name).toBe("demo");
    expect(ext.attachTo.id).toBe("app/routes");
    expect(ext.attachTo.input).toBe("routes");
    expect(Object.isFrozen(ext)).toBe(true);
    expect(Object.isFrozen(ext.attachTo)).toBe(true);
  });

  it("throws on missing name", () => {
    expect(() =>
      createExtension({
        name: "",
        attachTo: { id: "x", input: "y" },
        output: [ref],
        factory: () => [],
      }),
    ).toThrowError(/name.*required/i);
  });

  it("throws on missing attachTo", () => {
    expect(() =>
      createExtension({
        name: "n",
        attachTo: { id: "", input: "y" },
        output: [ref],
        factory: () => [],
      }),
    ).toThrowError(/attachTo/);
  });

  it("extensionId uses kind:pluginId/name when kind present", () => {
    const ext = createExtension({
      kind: "page",
      name: "demo",
      attachTo: { id: "app/routes", input: "routes" },
      output: [ref],
      factory: () => [],
    });
    expect(extensionId(ext, "audiences")).toBe("page:audiences/demo");
  });

  it("extensionId falls back to pluginId/name without kind", () => {
    const ext = createExtension({
      name: "demo",
      attachTo: { id: "app/routes", input: "routes" },
      output: [ref],
      factory: () => [],
    });
    expect(extensionId(ext, "audiences")).toBe("audiences/demo");
  });
});

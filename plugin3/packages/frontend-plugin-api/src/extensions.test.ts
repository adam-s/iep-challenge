import { describe, it, expect } from "vitest";
import {
  createExtension,
  createExtensionDataRef,
  createExtensionInput,
  extensionId,
  isExtensionDefinition,
  isExtensionDataRef,
} from "./extensions.js";

const stringData = createExtensionDataRef<string>().with({ id: "test.string" });

describe("createExtensionDataRef", () => {
  it("brands the ref and produces id-bound values", () => {
    expect(isExtensionDataRef(stringData)).toBe(true);
    const v = stringData.with("hi");
    expect(v.id).toBe("test.string");
    expect(v.value).toBe("hi");
  });

  it("optional() carries the flag without changing id", () => {
    const opt = stringData.optional();
    expect(opt.id).toBe("test.string");
    expect(opt.config.optional).toBe(true);
  });

  it("rejects an empty id", () => {
    expect(() => createExtensionDataRef<string>().with({ id: "" })).toThrow(/non-empty/);
  });

  it("phantom T throws if read at runtime", () => {
    expect(() => stringData.T).toThrow(/phantom/);
  });
});

describe("createExtensionInput", () => {
  it("defaults to non-singleton, non-optional", () => {
    const input = createExtensionInput([stringData]);
    expect(input.config.singleton).toBe(false);
    expect(input.config.optional).toBe(false);
    expect(input.extensionData).toHaveLength(1);
  });

  it("honors singleton + optional flags", () => {
    const input = createExtensionInput([stringData], { singleton: true, optional: true });
    expect(input.config.singleton).toBe(true);
    expect(input.config.optional).toBe(true);
  });
});

describe("createExtension", () => {
  it("freezes the definition and applies defaults", () => {
    const ext = createExtension({
      kind: "page",
      name: "home",
      attachTo: { id: "app/routes", input: "routes" },
      output: [stringData],
      factory: () => [stringData.with("x")],
    });
    expect(isExtensionDefinition(ext)).toBe(true);
    expect(ext.disabled).toBe(false);
    expect(Object.isFrozen(ext)).toBe(true);
    expect(ext.attachTo).toEqual({ id: "app/routes", input: "routes" });
  });

  it("requires attachTo id + input", () => {
    expect(() =>
      createExtension({
        // @ts-expect-error missing input
        attachTo: { id: "app/routes" },
        output: [stringData],
        factory: () => [],
      }),
    ).toThrow(/attachTo/);
  });

  it("rejects kind/name with separators", () => {
    expect(() =>
      createExtension({
        kind: "pa/ge",
        name: "home",
        attachTo: { id: "app/routes", input: "routes" },
        output: [],
        factory: () => [],
      }),
    ).toThrow(/lowercase/);
  });
});

describe("extensionId", () => {
  it("forms kind:namespace/name", () => {
    const ext = createExtension({
      kind: "page",
      name: "home",
      attachTo: { id: "app/routes", input: "routes" },
      output: [],
      factory: () => [],
    });
    expect(extensionId(ext, "hello")).toBe("page:hello/home");
  });

  it("omits name for an index extension", () => {
    const ext = createExtension({
      attachTo: { id: "app/routes", input: "routes" },
      output: [],
      factory: () => [],
    });
    expect(extensionId(ext, "hello")).toBe("hello");
  });
});

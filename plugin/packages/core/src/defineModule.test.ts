import { describe, expect, it } from "vitest";
import { defineModule } from "./defineModule.js";

describe("defineModule (D-0039 §5)", () => {
  it("produces a frozen Plugin value with the extends field preserved", () => {
    const mod = defineModule({
      id: "messages-module-markdown",
      extends: "messages",
      version: "0.0.0",
      contributes: {},
    });
    expect(mod.id).toBe("messages-module-markdown");
    expect(mod.extends).toBe("messages");
    expect(mod.version).toBe("0.0.0");
    // The Plugin brand is set by definePlugin internally.
    expect((mod as { __plugin: boolean }).__plugin).toBe(true);
    expect(Object.isFrozen(mod)).toBe(true);
  });

  it("throws when `extends` is missing", () => {
    expect(() =>
      // @ts-expect-error — intentionally invalid for the runtime check.
      defineModule({
        id: "messages-module-markdown",
        version: "0.0.0",
        contributes: {},
      }),
    ).toThrow(/`extends` is required/);
  });

  it("throws when `extends` is an empty string", () => {
    expect(() =>
      defineModule({
        id: "messages-module-markdown",
        extends: "",
        version: "0.0.0",
        contributes: {},
      }),
    ).toThrow(/`extends` is required/);
  });

  it("inherits the same validation rules as definePlugin (id required)", () => {
    expect(() =>
      defineModule({
        id: "",
        extends: "messages",
        version: "0.0.0",
        contributes: {},
      }),
    ).toThrow(/`id` is required/);
  });

  it("accepts the standard `contributes` shape modules typically use", () => {
    const mod = defineModule({
      id: "messages-module-markdown",
      extends: "messages",
      version: "0.0.0",
      contributes: {
        // contributesTo would normally be ExtensionPoint refs; this
        // test asserts the manifest's `contributes` is preserved
        // verbatim through the factory.
        auditEmitters: ["messages-markdown.formatted"],
      },
    });
    expect(mod.contributes.auditEmitters).toEqual([
      "messages-markdown.formatted",
    ]);
  });
});

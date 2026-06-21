import { describe, it, expect } from "vitest";
import { c } from "@keystone/config-schema";
import { createBackendPlugin, createBackendModule, isRegistrationsFeature } from "./backendPlugin.js";
import { createExtensionPoint } from "./extensionPoint.js";
import { coreServices } from "./coreServices.js";

describe("createBackendPlugin", () => {
  it("collects an extension point + a single init with its deps", () => {
    const point = createExtensionPoint<{ add(x: string): void }>({ id: "hello.greetings" });
    const plugin = createBackendPlugin({
      pluginId: "hello",
      register(reg) {
        reg.registerExtensionPoint(point, { add: () => {} });
        reg.registerInit({
          deps: { logger: coreServices.logger, db: coreServices.database },
          init: async () => {},
        });
      },
    });
    expect(isRegistrationsFeature(plugin)).toBe(true);
    const r = plugin.getRegistration();
    expect(r.pluginId).toBe("hello");
    expect(r.moduleId).toBeUndefined();
    expect(r.extensionPoints).toHaveLength(1);
    expect(Object.keys(r.init.deps)).toEqual(["logger", "db"]);
  });

  it("throws if registerInit is called twice", () => {
    expect(() =>
      createBackendPlugin({
        pluginId: "dup",
        register(reg) {
          reg.registerInit({ deps: {}, init: async () => {} });
          reg.registerInit({ deps: {}, init: async () => {} });
        },
      }),
    ).toThrow(/exactly once/);
  });

  it("throws if register never calls registerInit", () => {
    expect(() =>
      createBackendPlugin({ pluginId: "empty", register() {} }),
    ).toThrow(/must call registerInit/);
  });

  it("carries the contributed config schema on the registration (and it is absent when omitted)", () => {
    const schema = c.object({ maxHits: c.number().default(100) });
    const withConfig = createBackendPlugin({
      pluginId: "cfg",
      config: schema,
      register: (reg) => reg.registerInit({ deps: {}, init: async () => {} }),
    });
    const without = createBackendPlugin({
      pluginId: "nocfg",
      register: (reg) => reg.registerInit({ deps: {}, init: async () => {} }),
    });
    expect(withConfig.getRegistration().config).toBe(schema);
    expect(without.getRegistration().config).toBeUndefined();
  });
});

describe("createBackendModule", () => {
  it("carries pluginId + moduleId and can depend on an extension point", () => {
    const point = createExtensionPoint<{ add(x: string): void }>({ id: "hello.greetings" });
    const mod = createBackendModule({
      pluginId: "hello",
      moduleId: "extra-greetings",
      register(reg) {
        reg.registerInit({ deps: { greetings: point }, init: async () => {} });
      },
    });
    const r = mod.getRegistration();
    expect(r.pluginId).toBe("hello");
    expect(r.moduleId).toBe("extra-greetings");
    expect(r.init.deps["greetings"]).toBe(point);
  });
});

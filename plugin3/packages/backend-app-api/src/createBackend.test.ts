import { describe, it, expect } from "vitest";
import {
  coreServices,
  createBackendModule,
  createBackendPlugin,
  createExtensionPoint,
  createServiceFactory,
  type LifecycleService,
} from "@keystone/backend-plugin-api";
import { createSpecializedBackend, type RootLifecycleController } from "./createBackend.js";

/** Minimal lifecycle controller + a plugin-scoped delegate, no hono/sqlite. */
function lifecycleFactories() {
  const controller: RootLifecycleController = (() => {
    const startup: Array<() => void | Promise<void>> = [];
    const shutdown: Array<() => void | Promise<void>> = [];
    return {
      addStartupHook: (fn) => startup.push(fn),
      addShutdownHook: (fn) => shutdown.push(fn),
      startup: async () => {
        for (const fn of startup) await fn();
      },
      shutdown: async () => {
        for (const fn of shutdown.reverse()) await fn();
      },
    };
  })();
  return [
    createServiceFactory({ service: coreServices.rootLifecycle, factory: () => controller }),
    createServiceFactory({
      service: coreServices.lifecycle,
      deps: { root: coreServices.rootLifecycle },
      factory: ({ root }) => root as LifecycleService,
    }),
  ];
}

describe("createSpecializedBackend boot", () => {
  it("runs a plugin's modules before the plugin so extension points are filled", async () => {
    const greetings = createExtensionPoint<{ add(s: string): void; list(): string[] }>({
      id: "hello.greetings",
    });
    const seen: string[] = [];

    const backend = createSpecializedBackend({ defaultServiceFactories: lifecycleFactories() });

    backend.add(
      createBackendPlugin({
        pluginId: "hello",
        register(reg) {
          const items: string[] = [];
          reg.registerExtensionPoint(greetings, {
            add: (s) => items.push(s),
            list: () => items,
          });
          reg.registerInit({
            deps: { g: greetings },
            init: ({ g }) => {
              seen.push(...g.list());
            },
          });
        },
      }),
    );
    backend.add(
      createBackendModule({
        pluginId: "hello",
        moduleId: "extra",
        register(reg) {
          reg.registerInit({
            deps: { g: greetings },
            init: ({ g }) => g.add("from-module"),
          });
        },
      }),
    );

    await backend.start();
    expect(seen).toEqual(["from-module"]);
  });

  it("injects services and fires startup hooks", async () => {
    const events: string[] = [];
    const backend = createSpecializedBackend({ defaultServiceFactories: lifecycleFactories() });
    backend.add(
      createBackendPlugin({
        pluginId: "svc",
        register(reg) {
          reg.registerInit({
            deps: { lifecycle: coreServices.lifecycle, meta: coreServices.pluginMetadata },
            init: ({ lifecycle, meta }) => {
              events.push(`init:${meta.getId()}`);
              lifecycle.addStartupHook(() => {
                events.push("startup");
              });
            },
          });
        },
      }),
    );
    await backend.start();
    expect(events).toEqual(["init:svc", "startup"]);
  });

  it("errors when an init depends on an unregistered extension point", async () => {
    const ghost = createExtensionPoint<{}>({ id: "x.ghost" });
    const backend = createSpecializedBackend({ defaultServiceFactories: lifecycleFactories() });
    backend.add(
      createBackendPlugin({
        pluginId: "x",
        register(reg) {
          reg.registerInit({ deps: { g: ghost }, init: () => {} });
        },
      }),
    );
    await expect(backend.start()).rejects.toThrow(/no plugin\/module registered/);
  });
});

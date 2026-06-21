import { describe, it, expect } from "vitest";
import {
  coreServices,
  createServiceFactory,
  createServiceRef,
} from "@keystone/backend-plugin-api";
import { ServiceRegistry } from "./ServiceRegistry.js";

describe("ServiceRegistry", () => {
  it("memoizes a root service as a singleton", async () => {
    let builds = 0;
    const ref = createServiceRef<{ n: number }, "root">({ id: "t.root", scope: "root" });
    const reg = new ServiceRegistry([
      createServiceFactory({
        service: ref,
        factory: () => {
          builds += 1;
          return { n: 1 };
        },
      }),
    ]);
    await reg.get(ref, "a");
    await reg.get(ref, "b");
    expect(builds).toBe(1);
  });

  it("builds one plugin-scoped instance per plugin", async () => {
    const ref = createServiceRef<{ owner: string }>({ id: "t.plugin" });
    const reg = new ServiceRegistry([
      createServiceFactory({
        service: ref,
        deps: { meta: coreServices.pluginMetadata },
        factory: ({ meta }) => ({ owner: (meta as { getId(): string }).getId() }),
      }),
    ]);
    expect((await reg.get(ref, "alpha")).owner).toBe("alpha");
    expect((await reg.get(ref, "beta")).owner).toBe("beta");
  });

  it("synthesizes pluginMetadata from the requesting plugin id", async () => {
    const reg = new ServiceRegistry();
    expect((await reg.get(coreServices.pluginMetadata, "hello")).getId()).toBe("hello");
  });

  it("runs createRootContext once per factory across plugins", async () => {
    let contexts = 0;
    const ref = createServiceRef<{ tag: string }>({ id: "t.ctx" });
    const reg = new ServiceRegistry([
      createServiceFactory({
        service: ref,
        createRootContext: () => {
          contexts += 1;
          return { base: "shared" };
        },
        factory: (_d, ctx: { base: string }) => ({ tag: ctx.base }),
      }),
    ]);
    await reg.get(ref, "a");
    await reg.get(ref, "b");
    expect(contexts).toBe(1);
  });

  it("throws for an unregistered service", async () => {
    const ref = createServiceRef<{}>({ id: "t.missing" });
    await expect(new ServiceRegistry().get(ref, "x")).rejects.toThrow(/no factory registered/);
  });

  it("detects a dependency cycle", async () => {
    const a = createServiceRef<{}, "root">({ id: "t.cyc.a", scope: "root" });
    const b = createServiceRef<{}, "root">({ id: "t.cyc.b", scope: "root" });
    const reg = new ServiceRegistry([
      createServiceFactory({ service: a, deps: { b }, factory: () => ({}) }),
      createServiceFactory({ service: b, deps: { a }, factory: () => ({}) }),
    ]);
    await expect(reg.get(a, "x")).rejects.toThrow(/cycle detected/);
  });
});

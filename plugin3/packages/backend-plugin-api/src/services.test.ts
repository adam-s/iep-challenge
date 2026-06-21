import { describe, it, expect } from "vitest";
import {
  createServiceRef,
  createServiceFactory,
  isServiceRef,
  isServiceFactory,
} from "./services.js";

const rootDep = createServiceRef<{ v: number }, "root">({ id: "test.rootDep", scope: "root" });
const pluginDep = createServiceRef<{ w: number }>({ id: "test.pluginDep" });

describe("createServiceRef", () => {
  it("defaults to plugin scope and brands", () => {
    const ref = createServiceRef<string>({ id: "test.s" });
    expect(isServiceRef(ref)).toBe(true);
    expect(ref.scope).toBe("plugin");
  });
  it("honors root scope", () => {
    expect(rootDep.scope).toBe("root");
  });
  it("rejects empty id", () => {
    expect(() => createServiceRef<string>({ id: "" })).toThrow(/non-empty/);
  });
});

describe("createServiceFactory", () => {
  it("builds a plugin-scoped factory with mixed deps", () => {
    const svc = createServiceRef<{ out: string }>({ id: "test.svc" });
    const f = createServiceFactory({
      service: svc,
      deps: { r: rootDep, p: pluginDep },
      factory: (deps) => ({ out: `${deps.r.v}-${deps.p.w}` }),
    });
    expect(isServiceFactory(f)).toBe(true);
    expect(f.scope).toBe("plugin");
    expect(f.factory({ r: { v: 1 }, p: { w: 2 } }, undefined)).toEqual({ out: "1-2" });
  });

  it("rejects a root service depending on a plugin service (compile + runtime)", () => {
    const rootSvc = createServiceRef<{ x: number }, "root">({ id: "test.rootSvc", scope: "root" });
    expect(() =>
      // @ts-expect-error a plugin-scoped dep on a root factory is rejected by the root overload
      createServiceFactory({
        service: rootSvc,
        deps: { p: pluginDep },
        factory: () => ({ x: 1 }),
      }),
    ).toThrow(/root-scoped service may only depend on/);
  });

  it("threads createRootContext into the factory", async () => {
    const svc = createServiceRef<{ id: string }>({ id: "test.ctx" });
    const f = createServiceFactory({
      service: svc,
      deps: { r: rootDep },
      createRootContext: (deps) => ({ base: deps.r.v }),
      factory: (_deps, ctx: { base: number }) => ({ id: `ctx-${ctx.base}` }),
    });
    const ctx = await f.createRootContext!({ r: { v: 7 } });
    expect(await f.factory({ r: { v: 7 } }, ctx)).toEqual({ id: "ctx-7" });
  });
});

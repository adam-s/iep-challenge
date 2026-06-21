import { describe, it, expect } from "vitest";
import { createElement } from "react";
import {
  PageBlueprint,
  NavItemBlueprint,
  ApiBlueprint,
  createExtensionBlueprint,
} from "./blueprints.js";
import { coreExtensionData } from "./coreExtensionData.js";
import { createApiRef, createApiFactory } from "./apis.js";
import { createRouteRef } from "./routing.js";
import type { ExtensionDataValue } from "./extensions.js";

function collect(values: Iterable<ExtensionDataValue>): Map<string, unknown> {
  const m = new Map<string, unknown>();
  for (const v of values) m.set(v.id, v.value);
  return m;
}

const fakeCtx = { node: { id: "x" }, apis: { get: () => undefined }, config: {}, inputs: {} } as never;

describe("PageBlueprint", () => {
  it("yields reactElement + routePath, attaches to app/routes", () => {
    const ext = PageBlueprint.make({
      name: "home",
      params: { path: "/", element: createElement("div"), title: "Home" },
    });
    expect(ext.kind).toBe("page");
    expect(ext.attachTo).toEqual({ id: "app/routes", input: "routes" });
    const out = collect(ext.factory(fakeCtx));
    expect(out.get(coreExtensionData.routePath.id)).toBe("/");
    expect(out.get(coreExtensionData.title.id)).toBe("Home");
    expect(out.has(coreExtensionData.reactElement.id)).toBe(true);
  });

  it("attachTo override wins", () => {
    const ext = PageBlueprint.make({
      name: "home",
      attachTo: { id: "other", input: "slot" },
      params: { path: "/", element: createElement("div") },
    });
    expect(ext.attachTo).toEqual({ id: "other", input: "slot" });
  });
});

describe("NavItemBlueprint", () => {
  it("emits a navItem bound to a routeRef", () => {
    const routeRef = createRouteRef();
    const ext = NavItemBlueprint.make({
      name: "home",
      params: { routeRef, label: "Home", order: 1 },
    });
    const out = collect(ext.factory(fakeCtx));
    const item = out.get(coreExtensionData.navItem.id) as { label: string; order: number };
    expect(item.label).toBe("Home");
    expect(item.order).toBe(1);
  });
});

describe("ApiBlueprint", () => {
  it("emits the api factory as data", () => {
    const apiRef = createApiRef<{ ping(): string }>().with({ id: "plugin.test.ping" });
    const factory = createApiFactory(apiRef, { ping: () => "pong" });
    const ext = ApiBlueprint.make({ name: "ping", params: factory });
    expect(ext.attachTo).toEqual({ id: "root", input: "apis" });
    const out = collect(ext.factory(fakeCtx));
    expect(out.get(coreExtensionData.apiFactory.id)).toBe(factory);
  });
});

describe("createExtensionBlueprint.makeWithOverrides", () => {
  it("lets the override wrap the original factory", () => {
    const data = coreExtensionData.title;
    const bp = createExtensionBlueprint<{ n: number }, typeof data>({
      kind: "thing",
      attachTo: { id: "p", input: "i" },
      output: [data],
      *factory(params) {
        yield data.with(`n=${params.n}`);
      },
    });
    const ext = bp.makeWithOverrides({
      name: "custom",
      output: [data],
      *factory(original) {
        // call original with fixed params, then re-emit
        for (const v of original({ n: 42 })) yield v;
      },
    });
    const out = collect(ext.factory(fakeCtx));
    expect(out.get(data.id)).toBe("n=42");
  });
});

import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { buildRouteTree } from "./routeTree.js";
import type { RouteData } from "./coreExtensionData.js";

describe("buildRouteTree", () => {
  it("maps each RouteData contribution to a RouteObject", () => {
    const a = createElement("div", null, "a");
    const b = createElement("div", null, "b");
    const routes: readonly RouteData[] = [
      { path: "/feed", element: a },
      { path: "/meetings/:id", element: b, title: "Meeting" },
    ];
    const tree = buildRouteTree(routes);
    expect(tree).toHaveLength(2);
    expect(tree[0]).toEqual({ path: "/feed", element: a });
    expect(tree[1]).toEqual({ path: "/meetings/:id", element: b });
  });

  it("returns an empty array for no contributions", () => {
    expect(buildRouteTree([])).toEqual([]);
  });

  it("does not collapse duplicate paths — the caller decides the policy", () => {
    const a = createElement("div", null, "a");
    const b = createElement("div", null, "b");
    const tree = buildRouteTree([
      { path: "/x", element: a },
      { path: "/x", element: b },
    ]);
    expect(tree).toHaveLength(2);
  });
});

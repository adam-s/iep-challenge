import { describe, it, expect } from "vitest";
import {
  createRouteRef,
  createSubRouteRef,
  createExternalRouteRef,
  isRouteRef,
  isSubRouteRef,
  isExternalRouteRef,
} from "./routing.js";

describe("createRouteRef", () => {
  it("brands and records params", () => {
    const ref = createRouteRef({ params: ["id"] });
    expect(isRouteRef(ref)).toBe(true);
    expect(ref.params).toEqual(["id"]);
  });
});

describe("createSubRouteRef", () => {
  it("merges parent params and requires a leading slash", () => {
    const parent = createRouteRef({ params: ["matterId"] });
    const sub = createSubRouteRef(parent, { path: "/docs/:docId", params: ["docId"] });
    expect(isSubRouteRef(sub)).toBe(true);
    expect(sub.params).toEqual(["matterId", "docId"]);
    expect(sub.parent).toBe(parent);
  });

  it("rejects a path without a leading slash", () => {
    const parent = createRouteRef();
    expect(() => createSubRouteRef(parent, { path: "docs" })).toThrow(/must start with/);
  });
});

describe("createExternalRouteRef", () => {
  it("captures optional + defaultTarget", () => {
    const ref = createExternalRouteRef({ optional: true, defaultTarget: "catalog.entity" });
    expect(isExternalRouteRef(ref)).toBe(true);
    expect(ref.optional).toBe(true);
    expect(ref.defaultTarget).toBe("catalog.entity");
  });
});

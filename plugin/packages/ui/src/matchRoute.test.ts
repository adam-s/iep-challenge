import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { matchRoute } from "./matchRoute.js";
import type { RouteData } from "./coreExtensionData.js";

const e = (label: string) => createElement("div", null, label);

const routes: readonly RouteData[] = [
  { path: "/", element: e("home") },
  { path: "/admin", element: e("admin") },
  { path: "/admin/:section", element: e("admin-section") },
  { path: "/admin/persona", element: e("admin-persona") },
  { path: "/feed", element: e("feed") },
  { path: "/feed/:threadId", element: e("feed-thread") },
  { path: "/meetings", element: e("meetings") },
  { path: "/meetings/:id", element: e("meeting") },
  { path: "/meetings/:id/pwn", element: e("meeting-pwn") },
];

describe("matchRoute", () => {
  it("matches static paths", () => {
    const m = matchRoute("/admin", routes);
    expect(m?.route.path).toBe("/admin");
    expect(m?.params).toEqual({});
  });

  it("returns undefined for an unknown path", () => {
    expect(matchRoute("/nope", routes)).toBeUndefined();
  });

  it("matches dynamic segments and captures params", () => {
    const m = matchRoute("/feed/th_abc", routes);
    expect(m?.route.path).toBe("/feed/:threadId");
    expect(m?.params).toEqual({ threadId: "th_abc" });
  });

  it("prefers a literal over a dynamic segment when both match", () => {
    const m = matchRoute("/admin/persona", routes);
    expect(m?.route.path).toBe("/admin/persona");
    expect(m?.params).toEqual({});
  });

  it("matches nested dynamic + literal mixtures", () => {
    const m = matchRoute("/meetings/meet_xyz/pwn", routes);
    expect(m?.route.path).toBe("/meetings/:id/pwn");
    expect(m?.params).toEqual({ id: "meet_xyz" });
  });

  it("matches the root path", () => {
    const m = matchRoute("/", routes);
    expect(m?.route.path).toBe("/");
  });

  it("decodes percent-encoded params", () => {
    const m = matchRoute("/feed/th%20one", routes);
    expect(m?.params).toEqual({ threadId: "th one" });
  });

  it("is exhaustive — extra trailing segments are not a match", () => {
    expect(matchRoute("/admin/persona/extra", routes)).toBeUndefined();
  });

  it("supports trailing splat (*)", () => {
    const local: readonly RouteData[] = [{ path: "/files/*", element: e("f") }];
    const m = matchRoute("/files/a/b/c", local);
    expect(m?.params).toEqual({ "*": "a/b/c" });
  });
});

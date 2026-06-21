import { describe, it, expect, afterEach } from "vitest";
import { createElement } from "react";
import { render, screen, cleanup } from "@testing-library/react";
import {
  createFrontendPlugin,
  createRouteRef,
  NavItemBlueprint,
  PageBlueprint,
} from "@keystone/frontend-plugin-api";
import { createApp } from "@keystone/frontend-app-api";
import { appShellExtensions } from "./extensions.js";

const route = createRouteRef();
const demo = createFrontendPlugin({
  pluginId: "demo",
  routes: { home: route },
  extensions: [
    PageBlueprint.make({
      name: "home",
      params: { path: "/", element: createElement("p", null, "page body"), routeRef: route },
    }),
    NavItemBlueprint.make({ name: "home", params: { routeRef: route, label: "Home" } }),
  ],
});

afterEach(() => cleanup());

describe("appShellExtensions", () => {
  it("override the built-in chrome and keep the page/nav wiring intact", () => {
    const app = createApp({ plugins: [demo], extensions: appShellExtensions });
    render(app.element);
    // shell chrome
    expect(screen.getByText("Keystone")).toBeTruthy(); // brand
    expect(screen.getByText("Search…")).toBeTruthy(); // top bar
    // contributed nav item resolves through the shell sidebar
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("href")).toBe("/");
    // routed page renders inside the shell page area
    expect(screen.getByText("page body")).toBeTruthy();
  });
});

/**
 * Host-owned "root" extensions — the well-known ids plugins attach
 * to when contributing UI. Mirrors Backstage's AppRoot/AppLayout/
 * AppNav/AppRoutes:
 *
 *   app/root           — implicit root (no extension); children
 *                        attach to its `children` input
 *   layout:core/app    — wraps the chrome (sidebar + topbar + main)
 *                        inputs: nav (singleton), routes (singleton)
 *   nav:core/app       — sidebar; collects nav-item data
 *                        input: items (array of NavItemData)
 *   routes:core/app    — page registry; collects route data
 *                        input: routes (array of RouteData)
 *
 * The factories return ReactElements; the host's Next layout pulls
 * the layout extension's output and renders it.
 */
import type { ReactElement } from "react";
import { createExtension, createExtensionInput } from "@plugin/core";
import {
  navItemDataRef,
  pageHelpDataRef,
  reactElementDataRef,
  routeDataRef,
  type NavItemData,
  type RouteData,
} from "./coreExtensionData.js";

export function createAppNavExtension(args: {
   
  render(items: readonly NavItemData[]): ReactElement;
}): ReturnType<typeof createExtension> {
  return createExtension({
    kind: "nav",
    name: "app",
    attachTo: { id: "layout:core/app", input: "nav" },
    inputs: {
      items: createExtensionInput({
        extensionData: [navItemDataRef],
      }),
    },
    output: [reactElementDataRef],
    factory(ctx) {
      const itemsInput = ctx.inputs["items"];
      if (itemsInput === undefined || !("children" in itemsInput)) {
        throw new Error("nav:core/app: `items` input is required");
      }
      const items = [...itemsInput.map(navItemDataRef)].sort((a, b) => {
        const ao = a.order ?? 100;
        const bo = b.order ?? 100;
        if (ao !== bo) return ao - bo;
        return a.label.localeCompare(b.label);
      });
      return [reactElementDataRef.with(args.render(items))];
    },
  });
}

export function createAppRoutesExtension(args: {
   
  notFound: () => ReactElement;
   
  render?(args: {
    matched: RouteData | undefined;
    routes: readonly RouteData[];
    pathname: string;
  }): ReactElement;
}): ReturnType<typeof createExtension> {
  return createExtension({
    kind: "routes",
    name: "app",
    attachTo: { id: "layout:core/app", input: "routes" },
    inputs: {
      routes: createExtensionInput({
        extensionData: [routeDataRef],
      }),
    },
    output: [reactElementDataRef],
    factory(ctx) {
      const routesInput = ctx.inputs["routes"];
      if (routesInput === undefined || !("children" in routesInput)) {
        throw new Error("routes:core/app: `routes` input is required");
      }
      const routes = [...routesInput.map(routeDataRef)];
      const render =
        args.render ??
        ((args2) =>
          args2.matched?.element ?? args.notFound());
      return [reactElementDataRef.with(render({ matched: undefined, routes, pathname: "" }))];
    },
  });
}

export function createAppHelpExtension(): ReturnType<typeof createExtension> {
  return createExtension({
    kind: "help",
    name: "pages",
    attachTo: { id: "app/root", input: "children" },
    inputs: {
      blocks: createExtensionInput({
        extensionData: [pageHelpDataRef],
      }),
    },
    output: [],
    factory(ctx) {

      const blocksInput = ctx.inputs["blocks"];
      void blocksInput;
      return [];
    },
  });
}

export function createAppLayoutExtension(args: {
  render(args: { nav: ReactElement; content: ReactElement }): ReactElement;
}): ReturnType<typeof createExtension> {
  return createExtension({
    kind: "layout",
    name: "app",
    attachTo: { id: "app/root", input: "children" },
    inputs: {
      nav: createExtensionInput({
        extensionData: [reactElementDataRef],
        singleton: true,
      }),
      routes: createExtensionInput({
        extensionData: [reactElementDataRef],
        singleton: true,
      }),
    },
    output: [reactElementDataRef],
    factory(ctx) {
      const nav = ctx.inputs["nav"];
      const routes = ctx.inputs["routes"];
      if (nav === undefined || "children" in nav) {
        throw new Error("layout:core/app: `nav` input must resolve to a singleton");
      }
      if (routes === undefined || "children" in routes) {
        throw new Error("layout:core/app: `routes` input must resolve to a singleton");
      }
      return [
        reactElementDataRef.with(
          args.render({
            nav: nav.get(reactElementDataRef),
            content: routes.get(reactElementDataRef),
          }),
        ),
      ];
    },
  });
}

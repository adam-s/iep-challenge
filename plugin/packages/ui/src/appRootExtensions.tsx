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

/**
 * The sidebar nav extension. Aggregates every NavItemData the
 * plugins contributed, sorts by `order` (asc, default 100), groups
 * by `section`, and returns a React element ready to render.
 */
export function createAppNavExtension(args: {
  /** Renderer for the assembled nav data — usually a Sidebar component. */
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

/**
 * The pages registry. Collects every RouteData contributed by
 * plugins; the host's Next dynamic catch-all route renders the
 * matching element.
 */
export function createAppRoutesExtension(args: {
  /** Default 404 fallback element. */
  notFound: () => ReactElement;
  /** Optional: customize the wrapping for matched routes. */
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
      // The framework's host wraps this with a thin path-router at
      // render time; for now factory returns a placeholder element
      // that records the registered route paths. The real match
      // happens in the host's Next page where the pathname is known.
      // `matched.element` is optional (D-0039 §6 — a RouteData may
      // ship a render-fn instead). This pre-render path is only used
      // by the no-op test shim, so when there's no static element we
      // fall back to notFound() — the real catch-all calls render(ctx)
      // when present.
      const render =
        args.render ??
        ((args2) =>
          args2.matched?.element ?? args.notFound());
      return [reactElementDataRef.with(render({ matched: undefined, routes, pathname: "" }))];
    },
  });
}

/**
 * Iter 29: page-help registry. Collects every PageHelpData
 * contribution; the host's HelpDrawer slot resolves the matching
 * block by current pathname + active persona kind. The factory
 * just records the blocks — the actual rendering happens in the
 * client HelpDrawer component, fed from a `childrenOf` query in
 * the host's layout.
 */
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
      // No output needed — host reads blocks via childrenOf().
      // Keep the parent registered so the extension graph validates.
      const blocksInput = ctx.inputs["blocks"];
      void blocksInput;
      return [];
    },
  });
}

/**
 * The layout extension — the chrome that wraps everything. The host
 * registers this with a concrete shell renderer (sidebar + topbar +
 * main). Inputs `nav` and `routes` are singleton ReactElements from
 * the two extensions above.
 */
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

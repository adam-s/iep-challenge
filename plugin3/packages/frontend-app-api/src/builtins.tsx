/**
 * The framework-provided "spine" extensions every app has. Plugins
 * attach to these well-known ids:
 *
 *   root            — apis attach here (root:apis); owns the React root
 *   app/layout      — the chrome (nav + content); attaches to root:app
 *   app/nav         — sidebar; nav items attach here (app/nav:items)
 *   app/routes      — the router; pages attach here (app/routes:routes)
 *
 * An app can override any of these by contributing an extension with the
 * same id (last-wins in createApp), e.g. to swap in our design-system
 * chrome. The defaults here are intentionally plain.
 */
import { createElement, Fragment, type ReactElement, type ReactNode } from "react";
import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import {
  ApiProvider,
  coreExtensionData,
  createExtension,
  createExtensionInput,
  useRouteRef,
  type ApiHolder,
  type ExtensionDataContainer,
  type NavItemData,
} from "@keystone/frontend-plugin-api";

export const ROOT_APIS_INPUT = "apis";

/** Renders one nav item, resolving its routeRef to a URL at render time. */
function NavLinkItem(props: { readonly item: NavItemData }): ReactElement {
  const resolve = useRouteRef(props.item.routeRef);
  return createElement(Link, { to: resolve(undefined as never) }, props.item.label);
}

function DefaultNav(props: { readonly items: ReadonlyArray<NavItemData> }): ReactElement {
  const sorted = [...props.items].sort(
    (a, b) => (a.order ?? 100) - (b.order ?? 100) || a.label.localeCompare(b.label),
  );
  return createElement(
    "nav",
    { "aria-label": "Primary" },
    ...sorted.map((item, i) => createElement(NavLinkItem, { key: i, item })),
  );
}

function DefaultLayout(props: {
  readonly nav: ReactNode;
  readonly content: ReactNode;
}): ReactElement {
  return createElement(
    "div",
    { className: "wp-app" },
    createElement("aside", { className: "wp-sidebar" }, props.nav),
    createElement("main", { className: "wp-main" }, props.content),
  );
}

function singleton(
  input: ExtensionDataContainer | undefined,
  ref: typeof coreExtensionData.reactElement,
  label: string,
): ReactElement {
  const el = input?.get(ref);
  if (el === undefined) throw new Error(`builtin: required singleton input "${label}" was empty`);
  return el;
}

export function createBuiltinExtensions(options: {
  readonly apis: ApiHolder;
}): ReturnType<typeof createExtension>[] {
  const rootExtension = createExtension({
    // No kind/name → extensionId(ext, "root") === "root".
    // The root attaches to nothing; buildAppTree treats id "root" specially,
    // so this attachTo is never consulted (it just satisfies the validator).
    attachTo: { id: "root", input: "self" },
    inputs: {
      apis: createExtensionInput([coreExtensionData.apiFactory]),
      app: createExtensionInput([coreExtensionData.reactElement], { singleton: true }),
      elements: createExtensionInput([coreExtensionData.reactElement]),
    },
    output: [coreExtensionData.reactElement],
    factory(ctx) {
      const app = singleton(ctx.inputs.app, coreExtensionData.reactElement, "root:app");
      const extra = ctx.inputs.elements.map((c, i) =>
        createElement("div", { key: `el-${i}`, hidden: true }, c.get(coreExtensionData.reactElement)),
      );
      const tree = createElement(
        BrowserRouter,
        { future: { v7_startTransition: true, v7_relativeSplatPath: true } },
        createElement(ApiProvider, {
          apis: options.apis,
          children: createElement(Fragment, null, app, ...extra),
        }),
      );
      return [coreExtensionData.reactElement.with(tree)];
    },
  });

  const layoutExtension = createExtension({

    name: "layout",
    attachTo: { id: "root", input: "app" },
    inputs: {
      nav: createExtensionInput([coreExtensionData.reactElement], { singleton: true, optional: true }),
      content: createExtensionInput([coreExtensionData.reactElement], { singleton: true }),
    },
    output: [coreExtensionData.reactElement],
    factory(ctx) {
      const nav = ctx.inputs.nav?.get(coreExtensionData.reactElement) ?? null;
      const content = singleton(ctx.inputs.content, coreExtensionData.reactElement, "app/layout:content");
      return [coreExtensionData.reactElement.with(createElement(DefaultLayout, { nav, content }))];
    },
  });

  const navExtension = createExtension({

    name: "nav",
    attachTo: { id: "app/layout", input: "nav" },
    inputs: {
      items: createExtensionInput([coreExtensionData.navItem]),
    },
    output: [coreExtensionData.reactElement],
    factory(ctx) {
      const items = ctx.inputs.items
        .map((c) => c.get(coreExtensionData.navItem))
        .filter((x): x is NavItemData => x !== undefined);
      return [coreExtensionData.reactElement.with(createElement(DefaultNav, { items }))];
    },
  });

  const routesExtension = createExtension({

    name: "routes",
    attachTo: { id: "app/layout", input: "content" },
    inputs: {
      routes: createExtensionInput([coreExtensionData.reactElement, coreExtensionData.routePath]),
    },
    output: [coreExtensionData.reactElement],
    factory(ctx) {
      const routeEls = ctx.inputs.routes.map((c, i) => {
        const path = c.get(coreExtensionData.routePath);
        const element = c.get(coreExtensionData.reactElement);
        return createElement(Route, { key: path ?? i, path, element });
      });
      return [coreExtensionData.reactElement.with(createElement(Routes, null, ...routeEls))];
    },
  });

  return [rootExtension, layoutExtension, navExtension, routesExtension];
}

/**
 * Convenience that registers the three host-owned UI root extensions
 * — AppLayout, AppNav, AppRoutes — against an ExtensionRegistry so
 * plugin contributions (nav-items, pages) have parents to attach to.
 *
 * The host calls this after activate(); tests can call it too when
 * they care about resolving the tree end-to-end. Without the roots,
 * any plugin contribution under contributes.extensions raises an
 * "unknown parent" error at resolve() time.
 *
 * Render callbacks are optional — the test mode uses no-op stand-ins.
 */
import type { ReactElement } from "react";
import {
  createAppHelpExtension,
  createAppLayoutExtension,
  createAppNavExtension,
  createAppRoutesExtension,
} from "./appRootExtensions.js";
import type { NavItemData, RouteData } from "./coreExtensionData.js";

interface RegistryLike {
  registerRoot(ext: unknown): void;
}

export interface HostUIRootRenderers {
  renderNav?(items: readonly NavItemData[]): ReactElement;
  renderRoutes?(args: {
    matched: RouteData | undefined;
    routes: readonly RouteData[];
    pathname: string;
  }): ReactElement;
  renderLayout?(args: { nav: ReactElement; content: ReactElement }): ReactElement;
  notFound?(): ReactElement;
}

const NOOP_ELEMENT = { type: "div", props: { children: null } } as unknown as ReactElement;

export function registerHostUIRoots(
  registry: RegistryLike,
  renderers: HostUIRootRenderers = {},
): void {
  const renderNav = renderers.renderNav ?? (() => NOOP_ELEMENT);
  const renderLayout = renderers.renderLayout ?? (() => NOOP_ELEMENT);
  const notFound = renderers.notFound ?? (() => NOOP_ELEMENT);
  const baseRender =
    renderers.renderRoutes ??
    ((args: {
      matched: RouteData | undefined;
      routes: readonly RouteData[];
      pathname: string;
    }) => args.matched?.element ?? notFound());
  registry.registerRoot(createAppLayoutExtension({ render: renderLayout }));
  registry.registerRoot(createAppNavExtension({ render: renderNav }));
  registry.registerRoot(
    createAppRoutesExtension({ notFound, render: baseRender }),
  );
  // Iter 29: page-help root so plugin help blocks have a parent
  // to attach to. The host queries blocks via childrenOf().
  registry.registerRoot(createAppHelpExtension());
}

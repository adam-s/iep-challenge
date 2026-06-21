/**
 * Route-tree builder — translates the registry's flat list of
 * `RouteData` contributions into a `RouteObject[]` ready for React
 * Router 7's data router.
 *
 * Sits as a pure data → data helper so it can be unit-tested without
 * mounting a router. The catch-all route handler in `apps/host` calls
 * this once per request (resolves the registry; converts; mounts).
 *
 * Decoupling note: this helper does NOT depend on `@plugin/runtime`.
 * The host extracts the route data with
 * `extensionRegistry.childrenOf("routes:core/app", "routes", routeDataRef)`
 * and hands the array to this builder. That keeps the runtime
 * decoupled from React Router (D-0037).
 */
import type { RouteObject } from "react-router";
import type { RouteData } from "./coreExtensionData.js";

/**
 * Convert plugin route contributions into a flat React Router 7
 * RouteObject[]. Each contribution's `path` and `element` become one
 * RouteObject. Future iterations may layer nesting + loaders +
 * actions; the flat shape covers Tranche D.4–D.7's surfaces.
 */
export function buildRouteTree(
  routes: readonly RouteData[],
): readonly RouteObject[] {
  return routes.map(
    (route): RouteObject => ({
      path: route.path,
      element: route.element,
    }),
  );
}

/**
 * Builds the RouteResolutionApi from the instantiated tree.
 *
 * Every routable extension (a page) emits a `routePath` and, if it wants
 * to be addressable, a `routeRef`. We pair them into a ref→path map.
 * `resolve(ref)` then turns a ref + params into a concrete URL:
 *   - RouteRef        → its own path
 *   - SubRouteRef     → parent path + the sub path
 *   - ExternalRouteRef→ follow the app's binding to an internal ref
 * Params substitute into `:name` segments. Unbound/unknown refs resolve
 * to `undefined` so `useRouteRef` can throw a precise error.
 */
import {
  coreExtensionData,
  isExternalRouteRef,
  isRouteRef,
  isSubRouteRef,
  type AnyRouteRef,
  type AnyRouteRefParams,
  type ExternalRouteRef,
  type RouteRef,
  type RouteResolutionApi,
  type SubRouteRef,
} from "@keystone/frontend-plugin-api";
import type { AppTree } from "./appTree.js";

export type RouteBindings = Map<ExternalRouteRef<AnyRouteRefParams>, AnyRouteRef>;

export function buildRouteResolution(
  tree: AppTree,
  bindings: RouteBindings,
): RouteResolutionApi {
  const refToPath = new Map<RouteRef<AnyRouteRefParams>, string>();

  for (const node of tree.nodes.values()) {
    const instance = node.instance;
    if (instance === undefined) continue;
    const ref = instance.get(coreExtensionData.routeRef);
    const path = instance.get(coreExtensionData.routePath);
    if (ref !== undefined && path !== undefined) {
      refToPath.set(ref as RouteRef<AnyRouteRefParams>, path);
    }
  }

  function pathFor(ref: AnyRouteRef): string | undefined {
    if (isRouteRef(ref)) return refToPath.get(ref);
    if (isSubRouteRef(ref)) {
      const sub = ref as SubRouteRef<AnyRouteRefParams>;
      const base = refToPath.get(sub.parent);
      return base === undefined ? undefined : joinPaths(base, sub.path);
    }
    if (isExternalRouteRef(ref)) {
      const target = bindings.get(ref as ExternalRouteRef<AnyRouteRefParams>);
      return target === undefined ? undefined : pathFor(target);
    }
    return undefined;
  }

  return {
    resolve(ref) {
      const path = pathFor(ref as AnyRouteRef);
      if (path === undefined) return undefined;
      return (params) => substitute(path, params as Record<string, string> | undefined);
    },
  };
}

function joinPaths(a: string, b: string): string {
  return `${a.replace(/\/$/, "")}/${b.replace(/^\//, "")}`;
}

function substitute(pattern: string, params: Record<string, string> | undefined): string {
  return pattern.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, (_m, key: string) => {
    const v = params?.[key];
    if (v === undefined) {
      throw new Error(`route "${pattern}" requires param "${key}" but it was not supplied`);
    }
    return encodeURIComponent(v);
  });
}

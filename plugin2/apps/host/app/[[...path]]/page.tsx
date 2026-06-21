/**
 * The host catch-all — every page route in the app is dispatched
 * through this one file. Resolves the pathname against the
 * plugin-contributed route registry and renders the matching
 * element or render-function output.
 *
 * Plugin pages never import `next/*` or `@/boot`; everything
 * host-shaped flows through `ctx.getApi(...)`.
 *
 * Uses the optional `[[...path]]` form so the catch-all owns the
 * root `/` too.
 */
import { cloneElement, isValidElement, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { matchRoute, routeDataRef } from "@plugin/ui";
import {
  getServerApi,
  isNotFoundError,
  runWithServerApi,
  type ServerApiScope,
} from "@plugin/runtime";
import { getHost } from "@/boot";

interface PageProps {
  readonly params: Promise<{ readonly path?: readonly string[] }>;
  readonly searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function searchParamsToURLSearchParams(
  raw: Record<string, string | string[] | undefined> | undefined,
): URLSearchParams {
  const sp = new URLSearchParams();
  if (raw === undefined) return sp;
  for (const [k, v] of Object.entries(raw)) {
    if (Array.isArray(v)) for (const x of v) sp.append(k, x);
    else if (typeof v === "string") sp.set(k, v);
  }
  return sp;
}

export default async function CatchAllPage({
  params,
  searchParams,
}: PageProps): Promise<ReactNode> {
  const { path = [] } = await params;
  const rawSearch = searchParams !== undefined ? await searchParams : undefined;
  const pathname = "/" + path.join("/");
  const host = await getHost();
  const routes = host.instance.extensionRegistry.childrenOf(
    "routes:core/app",
    "routes",
    routeDataRef,
  );
  const match = matchRoute(pathname, routes);
  if (match === undefined) {
    notFound();
  }

  const sp = searchParamsToURLSearchParams(rawSearch);
  const scope: ServerApiScope = {
    hostRegistry: host.instance.apiRegistry,
  };

  try {
    return await runWithServerApi(scope, async () => {
      const { render, element } = match.route;
      if (render !== undefined) {
        return await render({
          params: match.params,
          pathname,
          searchParams: sp,
          getApi: getServerApi,
        });
      }
      if (element !== undefined && isValidElement(element)) {
        return cloneElement(element, {
          params: match.params,
          pathname,
        } as Record<string, unknown>);
      }
      notFound();
    });
  } catch (err) {
    if (isNotFoundError(err)) {
      notFound();
    }
    throw err;
  }
}

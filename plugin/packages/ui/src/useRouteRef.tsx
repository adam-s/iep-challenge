/**
 * useRouteRef — typed client hook for resolving a route ref to a URL.
 *
 * Per D-0030: plugin source files never hardcode URLs. They declare
 * a RouteRef (or consume an ExternalRouteRef the host binds to an
 * internal ref). At render time, `useRouteRef(ref)(params)` returns
 * the bound URL.
 *
 * The hook reads the binding map from React context. The host
 * installs the bindings once via `<RouteRefProvider bindings={...}>`
 * — typically in the same place it installs the ServerActionProvider
 * (the root layout). External refs flow through the same map after
 * the host resolves them to internals.
 */
"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { ExternalRouteRef, RouteRef } from "@plugin/core";

/**
 * A URL pattern with `{paramName}` placeholders, or a function
 * that builds a URL from params. The function form is the escape
 * hatch for non-substitutional URLs (query strings, route groups);
 * the string form is the common case.
 */
export type RouteBinding =
  | string
  | ((params: Record<string, string>) => string);

export type RouteBindings = Readonly<Record<string, RouteBinding>>;

const RouteRefContext = createContext<RouteBindings | null>(null);

export function RouteRefProvider({
  bindings,
  children,
}: {
  readonly bindings: RouteBindings;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <RouteRefContext.Provider value={bindings}>
      {children}
    </RouteRefContext.Provider>
  );
}

/**
 * Resolve a typed URL builder for a route ref. The returned
 * function accepts the ref's declared params and substitutes them
 * into the bound pattern.
 *
 * Throws when called outside a `<RouteRefProvider>` (the host
 * forgot to wrap the shell) or when the ref's id is not bound (the
 * host's bindRoutes() missed it).
 */
export function useRouteRef<P extends Record<string, string>>(
  ref: RouteRef<P> | ExternalRouteRef<P>,
): (params: P) => string {
  const bindings = useContext(RouteRefContext);
  if (bindings === null) {
    throw new Error(
      `useRouteRef("${ref.id}"): no RouteRefProvider in the tree — the host must wrap its layout with <RouteRefProvider bindings={...}>`,
    );
  }
  const binding = bindings[ref.id];
  if (binding === undefined) {
    throw new Error(
      `useRouteRef("${ref.id}"): ref is not bound — add an entry to the host's bindRoutes({ "${ref.id}": "/your/path" })`,
    );
  }
  return (params: P) =>
    typeof binding === "function" ? binding(params) : substitute(binding, params);
}

function substitute(
  pattern: string,
  params: Record<string, string>,
): string {
  return pattern.replace(/\{(\w+)\}/g, (_, key: string) => {
    const v = params[key];
    if (v === undefined) {
      throw new Error(
        `useRouteRef: pattern "${pattern}" requires param "${key}" but it was not supplied`,
      );
    }
    return encodeURIComponent(v);
  });
}

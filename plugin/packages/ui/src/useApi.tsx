"use client";

/**
 * `useApi(ref)` — client-side accessor for plugin-resolvable APIs
 * (D-0039 §3). The client-side mirror of `getServerApi(ref)`.
 *
 * Reads from an `<ApiProvider>` the host renders at the client
 * root. The provider takes an `ApiRegistry` (or any shape that
 * implements its `get<T>(ref: ApiRef<T>): T` method) and exposes
 * the resolver through React context.
 *
 * Same shape as Backstage's `useApi` hook. Plugin client
 * components import this from `@plugin/ui`; the host installs
 * `<ApiProvider apis={...}>` once in `apps/host/app/layout.tsx`
 * (in a "use client" boundary).
 */
import {
  createContext,
  useContext,
  type ReactNode,
} from "react";
import type { ApiRef } from "@plugin/core";

export interface ApiHolder {
  get<T>(ref: ApiRef<T>): T;
}

const ApiContext = createContext<ApiHolder | null>(null);

export interface ApiProviderProps {
  apis: ApiHolder;
  children: ReactNode;
}

export function ApiProvider({ apis, children }: ApiProviderProps): ReactNode {
  return <ApiContext.Provider value={apis}>{children}</ApiContext.Provider>;
}

/**
 * Resolve a typed ApiRef to its host-bound implementation. Throws
 * if called outside an `<ApiProvider>` (a programmer error — the
 * host must wrap the client root).
 */
export function useApi<T>(ref: ApiRef<T>): T {
  const holder = useContext(ApiContext);
  if (holder === null) {
    throw new Error(
      `useApi("${ref.id}"): no <ApiProvider> in the tree. ` +
        `The host must wrap its client root with <ApiProvider apis={...}>.`,
    );
  }
  return holder.get(ref);
}

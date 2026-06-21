"use client";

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

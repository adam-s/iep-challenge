/**
 * @keystone/frontend-test-utils — render plugin UI under test.
 *
 *   renderInApp(<MyPage/>, { apis: [[helloApiRef, fakeClient]], principal })
 *
 * wraps the element in a minimal app context: a stubbed ApiHolder from the
 * provided (ref, impl) pairs, a React Query provider (tRPC clients drive it),
 * a MemoryRouter, a permissive RouteResolutionApi (useRouteRef → "#"), and a
 * default IdentityApi (override the persona via `principal`). Component-level;
 * use `mountApp` for a full createApp.
 */
import { createElement, type ReactElement } from "react";
import { render, type RenderResult } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  ApiProvider,
  configApiRef,
  eventsApiRef,
  identityApiRef,
  routeResolutionApiRef,
  type AnyApiRef,
  type ApiHolder,
  type ApiRef,
  type EventsApi,
  type IdentityApi,
  type Principal,
  type RouteResolutionApi,
} from "@keystone/frontend-plugin-api";
import { readConfig } from "@keystone/config";
import { createApp, type CreateAppOptions, type KeystoneApp } from "@keystone/frontend-app-api";

export type ApiPair = readonly [AnyApiRef, unknown];

const permissiveRouteResolution: RouteResolutionApi = {
  resolve: () => () => "#",
};

/** No-op realtime in tests — components may subscribe; nothing fires. */
const inertEvents: EventsApi = { subscribe: () => () => {} };

function fixedIdentity(principal: Principal): IdentityApi {
  return {
    getPrincipal: () => principal,
    setPersona: () => {},
    availablePersonas: () => [{ ...principal, displayName: principal.id }],
    subscribe: () => () => {},
  };
}

class StubApiHolder implements ApiHolder {
  readonly #impls = new Map<string, unknown>();
  constructor(pairs: ReadonlyArray<ApiPair>, principal: Principal, config: Record<string, unknown>) {
    this.#impls.set(routeResolutionApiRef.id, permissiveRouteResolution);
    this.#impls.set(identityApiRef.id, fixedIdentity(principal));
    this.#impls.set(configApiRef.id, readConfig(config));
    this.#impls.set(eventsApiRef.id, inertEvents);
    // Explicit pairs win, so a test can override any default above.
    for (const [ref, impl] of pairs) this.#impls.set(ref.id, impl);
  }
  get<T>(ref: ApiRef<T>): T | undefined {
    return this.#impls.get(ref.id) as T | undefined;
  }
}

export interface RenderInAppOptions {
  /** (ApiRef, implementation) pairs the component-under-test depends on. */
  readonly apis?: ReadonlyArray<ApiPair>;
  /** Initial router entries (default ["/"]). */
  readonly routerEntries?: ReadonlyArray<string>;
  /** The active persona for the stubbed IdentityApi (default staff). */
  readonly principal?: Principal;
  /** Frontend config tree seeded into configApiRef (default empty). */
  readonly config?: Record<string, unknown>;
}

export function renderInApp(ui: ReactElement, options: RenderInAppOptions = {}): RenderResult {
  const apis = new StubApiHolder(
    options.apis ?? [],
    options.principal ?? { id: "test", kind: "staff" },
    options.config ?? {},
  );
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(
        MemoryRouter,
        {
          initialEntries: [...(options.routerEntries ?? ["/"])],
          future: { v7_startTransition: true, v7_relativeSplatPath: true },
        },
        createElement(ApiProvider, { apis, children: ui }),
      ),
    ),
  );
}

/** Build a full app via createApp (integration-style); render `app.element` yourself. */
export function mountApp(options: CreateAppOptions): KeystoneApp {
  return createApp(options);
}

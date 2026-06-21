/**
 * The React seam: how components reach utility APIs and resolve routes.
 *
 * `ApiProvider` puts the app's resolved ApiHolder in context; `useApi`
 * reads an implementation by ref. `useRouteRef` resolves a RouteRef /
 * ExternalRouteRef to a URL through the RouteResolutionApi (itself just
 * another utility API the app-api package provides), so route binding
 * goes through the same DI seam as everything else.
 */
import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import type { Config } from "@keystone/config";
import type { Principal } from "@keystone/rights";
import { createApiRef, type ApiHolder, type ApiRef } from "./apis.js";
import type {
  AnyRouteRefParams,
  ExternalRouteRef,
  RouteRef,
  SubRouteRef,
} from "./routing.js";

const ApiContext = createContext<ApiHolder | null>(null);

export function ApiProvider(props: {
  readonly apis: ApiHolder;
  readonly children: ReactNode;
}): ReactNode {
  return <ApiContext.Provider value={props.apis}>{props.children}</ApiContext.Provider>;
}

export function useApiHolder(): ApiHolder {
  const holder = useContext(ApiContext);
  if (holder === null) {
    throw new Error(
      "useApi: no <ApiProvider> in the tree — the app must wrap its root with one",
    );
  }
  return holder;
}

export function useApi<T>(ref: ApiRef<T>): T {
  const impl = useApiHolder().get(ref);
  if (impl === undefined) {
    throw new Error(
      `useApi("${ref.id}"): no implementation registered. Add an ApiBlueprint extension that provides it.`,
    );
  }
  return impl;
}

// ────────────────────────────────────────────────────── route resolution ──

export interface RouteResolutionApi {
  resolve<TParams extends AnyRouteRefParams>(
    ref: RouteRef<TParams> | SubRouteRef<TParams> | ExternalRouteRef<TParams>,
  ): ((params: TParams) => string) | undefined;
}

export const routeResolutionApiRef = createApiRef<RouteResolutionApi>().with({
  id: "core.routeResolution",
});

export function useRouteRef<TParams extends AnyRouteRefParams>(
  ref: RouteRef<TParams> | SubRouteRef<TParams> | ExternalRouteRef<TParams>,
): (params: TParams) => string {
  const resolution = useApi(routeResolutionApiRef);
  const resolved = resolution.resolve(ref);
  if (resolved === undefined) {
    throw new Error(
      "useRouteRef: ref is not bound to any path. " +
        "Bind external refs in createApp({ bindRoutes }), and ensure the target page is mounted.",
    );
  }
  return resolved;
}

// ──────────────────────────────────────────────────────────────── identity ──

/**
 * Who is using the app. The dev implementation switches personas (and is the
 * source the tRPC client reads to stamp the request); a real auth impl swaps
 * in behind the same ref. `getPrincipal()` MUST return a stable reference
 * until it actually changes (it backs useSyncExternalStore).
 */
/** A persona the dev switcher offers — a Principal plus a human label for the UI. */
export interface SwitchablePersona extends Principal {
  readonly displayName: string;
}

export interface IdentityApi {
  getPrincipal(): Principal;
  /** Dev only: switch the active persona (notifies subscribers). */
  setPersona(principal: Principal): void;
  /** Dev only: the personas the switcher offers (with display names). */
  availablePersonas(): ReadonlyArray<SwitchablePersona>;
  subscribe(onChange: () => void): () => void;
}

export const identityApiRef = createApiRef<IdentityApi>().with({ id: "core.identity" });

/** Reactive: re-renders the caller when the active persona changes. */
export function useIdentity(): Principal {
  const identity = useApi(identityApiRef);
  return useSyncExternalStore(identity.subscribe, () => identity.getPrincipal());
}

// ────────────────────────────────────────────────────────────────── config ──

/**
 * The app-wide frontend config: the backend's visibility-projected subset
 * (only `.frontend()` leaves), fetched from `GET /api/config` at boot. A
 * plugin reads ONLY its own section, typed by the shared `-common` schema:
 *   `useApi(configApiRef).getOptionalConfig(MY_PLUGIN_ID)?.getOptionalString("banner")`
 * Secrets/infra never reach here — they aren't projected.
 */
export const configApiRef = createApiRef<Config>().with({ id: "core.config" });

// ────────────────────────────────────────────────────────────────── events ──

/** Realtime topic subscription, backed by SSE. `subscribe` returns an unsubscribe. */
export interface EventsApi {
  subscribe(topic: string, listener: (data: unknown) => void): () => void;
}

export const eventsApiRef = createApiRef<EventsApi>().with({ id: "core.events" });

/**
 * The browser EventsApi: ONE multiplexed `EventSource` for the union of all active
 * topics — `GET /api/events?topics=<t1,t2,…>` (the backend streams `event: <topic>`
 * frames per topic on the single connection). This is deliberate: HTTP/1.1 caps a
 * browser at ~6 connections PER HOST, and an SSE stream is a long-lived connection —
 * so one-EventSource-per-topic (the old design) would let a topic-heavy page (the
 * student Change tab subscribes to messages + iep + workflow + consent + evaluation)
 * exhaust the pool and STARVE ordinary requests, hanging a POST forever. One shared
 * connection can't.
 *
 * A component turns an event into a React Query invalidate (see hello's `useNotices`)
 * — the channel only signals "changed"; the authorized read re-runs, so no sensitive
 * data rides SSE. The connection is rebuilt (coalesced on a microtask) whenever the
 * set of subscribed topics changes; the last unsubscribe closes it.
 */
export function createBrowserEventsApi(baseUrl = ""): EventsApi {
  const listeners = new Map<string, Set<(data: unknown) => void>>();
  let es: EventSource | undefined;
  let esKey = ""; // the comma-joined topic set the current EventSource is opened for
  let scheduled = false;

  const rebuild = (): void => {
    const topics = [...listeners.keys()].filter((t) => (listeners.get(t)?.size ?? 0) > 0).sort();
    const key = topics.join(",");
    if (key === esKey) return; // the active topic set hasn't changed — keep the connection
    es?.close();
    esKey = key;
    if (topics.length === 0) {
      es = undefined;
      return;
    }
    const next = new EventSource(`${baseUrl}/api/events?topics=${encodeURIComponent(key)}`);
    // EventSource auto-reconnects on error (built-in); surface it instead of failing
    // silently. The server's heartbeat keeps healthy connections open.
    next.addEventListener("error", () => {
      // eslint-disable-next-line no-console
      console.warn(`[keystone] realtime stream dropped — reconnecting…`);
    });
    for (const topic of topics) {
      next.addEventListener(topic, (event) => {
        let data: unknown;
        try {
          data = JSON.parse((event as MessageEvent<string>).data);
        } catch {
          data = undefined;
        }
        for (const l of [...(listeners.get(topic) ?? [])]) l(data);
      });
    }
    es = next;
  };

  // Coalesce the burst of subscribe/unsubscribe calls a single render emits (every
  // realtime hook on a page subscribes in its own effect) into ONE rebuild, so we
  // don't open-then-close a connection per hook.
  const sync = (): void => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      rebuild();
    });
  };

  return {
    subscribe(topic, listener) {
      let set = listeners.get(topic);
      if (set === undefined) {
        set = new Set();
        listeners.set(topic, set);
      }
      set.add(listener);
      sync();
      return () => {
        const s = listeners.get(topic);
        if (s === undefined) return;
        s.delete(listener);
        if (s.size === 0) listeners.delete(topic);
        sync();
      };
    },
  };
}

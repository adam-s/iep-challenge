/**
 * Server-side API accessor (D-0039 §3).
 *
 * Mirror of Backstage's `useApi(ref)` hook, but for server code
 * where React hooks don't run (RSC, server actions, route
 * handlers). The accessor reads from an `AsyncLocalStorage` scope
 * the host establishes per request, with the singleton host
 * registry as the fallback.
 *
 * Two-layer lookup:
 *
 * 1. Request scope — request-scoped refs (`identityApiRef`,
 *    `requestContextApiRef`) live here. Bound by the host's
 *    per-request middleware (or root server-component layout).
 * 2. Singleton host registry — every other ApiRef. Bound at
 *    `activate()` time and stays for the process lifetime.
 *
 * Plugin code never branches on which layer the ref lives in —
 * it always calls `await getServerApi(ref)` and the lookup
 * cascades.
 *
 * Lifecycle:
 *
 *   // host establishes the scope once per request
 *   return runWithServerApi(
 *     { hostRegistry, requestRegistry: bindRequestScopedApis(req) },
 *     () => renderPage(),
 *   );
 *
 *   // plugin reads from anywhere inside the scope
 *   const identity = await getServerApi(identityApiRef);
 *   const persona = await identity.getActivePersona();
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { ApiRegistry, type ApiRef } from "@plugin/core";

export interface ServerApiScope {
  /** Per-request overrides (identity, request context, etc.). */
  readonly requestRegistry?: ApiRegistry;
  /** Process-singleton host registry. Always present in a scope. */
  readonly hostRegistry: ApiRegistry;
}

const scope = new AsyncLocalStorage<ServerApiScope>();

/**
 * Resolve a ref to its current implementation. Cascades from the
 * request-scoped registry to the singleton host registry. Throws
 * if called outside a `runWithServerApi(...)` scope or if no impl
 * is registered.
 */
export async function getServerApi<T>(ref: ApiRef<T>): Promise<T> {
  const s = scope.getStore();
  if (s === undefined) {
    throw new Error(
      `getServerApi("${ref.id}"): no active server API scope. ` +
        `The host must wrap request-scoped code with runWithServerApi(...).`,
    );
  }
  if (s.requestRegistry !== undefined && s.requestRegistry.has(ref)) {
    return s.requestRegistry.get(ref);
  }
  return s.hostRegistry.get(ref);
}

/**
 * Run `fn` inside a server-API scope. The host calls this once per
 * request (typically from middleware or a root server-component
 * layout), binding the request-scoped refs and the singleton host
 * registry. Code that runs inside the scope can resolve any ref
 * via `getServerApi`.
 *
 * Async-aware: `AsyncLocalStorage.run` propagates the scope across
 * `await` boundaries within `fn`.
 */
export function runWithServerApi<R>(
  s: ServerApiScope,
  fn: () => R | Promise<R>,
): R | Promise<R> {
  return scope.run(s, fn);
}

/**
 * Synchronous escape hatch — return the current scope if one
 * exists, `undefined` otherwise. Useful for debugging and for
 * code paths that gracefully degrade when no scope is active
 * (e.g. boot-time logging).
 */
export function tryGetServerApiScope(): ServerApiScope | undefined {
  return scope.getStore();
}

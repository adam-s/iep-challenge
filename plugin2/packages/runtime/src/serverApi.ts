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
import {
  identityApiRef,
  ApiRegistry,
  type AccessPrincipal,
  type ApiRef,
  type Persona,
} from "@plugin/core";
import { hmrSingleton } from "./hmrSingleton.js";
import type {
  ServerActionInvocationResult,
} from "./serverActionRegistry.js";

export interface ServerApiScope {
   
  readonly requestRegistry?: ApiRegistry;
   
  readonly hostRegistry: ApiRegistry;
}

const scope = new AsyncLocalStorage<ServerApiScope>();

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

export function runWithServerApi<R>(
  s: ServerApiScope,
  fn: () => R | Promise<R>,
): R | Promise<R> {
  return scope.run(s, fn);
}

export function tryGetServerApiScope(): ServerApiScope | undefined {
  return scope.getStore();
}

// HMR-safe singleton for the scope provider. Without `globalThis`
// pinning, Next.js bundles each "use server" boundary with its own
// copy of @plugin/runtime — boot.ts's setHostScopeProvider lands in
// one copy while the form shim that calls runHostServerAction reads
// from a different copy and sees `null`. See CLAUDE.md "patterns
// learned the hard way" — module-scope singletons leak under HMR.
interface HostScopeProviderSlot {
  fn: (() => ServerApiScope | Promise<ServerApiScope>) | null;
}
const hostScopeProviderSlot = hmrSingleton<HostScopeProviderSlot>(
  "serverApi.hostScopeProvider",
  () => ({ fn: null }),
);

export function setHostScopeProvider(
  provider: () => ServerApiScope | Promise<ServerApiScope>,
): void {
  hostScopeProviderSlot.read().fn = provider;
}

export async function withServerActionScope<R>(
  fn: () => R | Promise<R>,
): Promise<R> {
  if (scope.getStore() !== undefined) {
    return await fn();
  }
  const provider = hostScopeProviderSlot.read().fn;
  if (provider === null) {
    throw new Error(
      "withServerActionScope: no host scope provider registered. " +
        "apps/host must call setHostScopeProvider at boot.",
    );
  }
  const s = await provider();
  return scope.run(s, fn) as R | Promise<R>;
}

export async function withPersonaScope<R>(
  ifNoPersona: () => R | Promise<R>,
  fn: (persona: Persona) => R | Promise<R>,
): Promise<R> {
  return withServerActionScope(async () => {
    const identity = await getServerApi(identityApiRef);
    const persona = await identity.getActivePersona();
    if (persona === undefined || persona === null) {
      return ifNoPersona();
    }
    return fn(persona);
  });
}

export interface HostServerActionRunner {
  run<O>(
    qualifiedName: string,
    input: unknown,
    options: { readonly actor: string; readonly principal?: AccessPrincipal },
  ): Promise<ServerActionInvocationResult<O>>;
}

// HMR-stable: stored on globalThis so Next dev's module replacement
// doesn't null it between getHost() and the first server-action call.
// See CLAUDE.md "Module-scope singletons holding pooled resources leak
// under HMR".
const RUNNER_KEY = "__plugin_host_server_action_runner__";
type RunnerGlobals = typeof globalThis & {
  [RUNNER_KEY]?: HostServerActionRunner | null;
};

export function setHostServerActionRunner(
  runner: HostServerActionRunner,
): void {
  (globalThis as RunnerGlobals)[RUNNER_KEY] = runner;
}

export async function runHostServerAction<O = unknown>(
  qualifiedName: string,
  input: unknown,
): Promise<ServerActionInvocationResult<O>> {
  const runner = (globalThis as RunnerGlobals)[RUNNER_KEY] ?? null;
  if (runner === null) {
    throw new Error(
      `runHostServerAction("${qualifiedName}"): no host runner registered. ` +
        `apps/host must call setHostServerActionRunner at boot.`,
    );
  }
  return withServerActionScope(async () => {
    const identity = await getServerApi(identityApiRef);
    const persona = await identity.getActivePersona();
    const actor = persona?.id ?? "anonymous";
    return runner.run<O>(qualifiedName, input, {
      actor,
      ...(persona !== undefined && persona !== null
        ? { principal: { personId: persona.id, kind: persona.kind } }
        : {}),
    });
  });
}

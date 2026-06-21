/**
 * @keystone/backend-test-utils — boot a real backend in a test and call it as
 * any persona.
 *
 *   const t = await bootTestBackend({ features: [helloBackendPlugin, helloModule] });
 *   const staff  = t.client<HelloRouter>("hello", { id: "casey", kind: "staff" });
 *   const parent = t.client<HelloRouter>("hello", { id: "pat",   kind: "family" });
 *   await staff.postNotice.mutate({ text: "hi" });        // staff may write
 *   expect((await parent.notices.query())[0]?.text).toBe("hi"); // parent reads it (shared)
 *   await expect(parent.postNotice.mutate({ text: "x" })).rejects.toThrow(/denied/); // wrong role
 *   await t.stop();
 *
 * This is the cross-role harness: one backend, many persona-scoped tRPC
 * clients. Each client is driven through `app.fetch` (no real socket for the
 * call) and stamps the dev `x-keystone-persona` header. The backend itself
 * listens on an ephemeral port (0); always `await t.stop()`.
 */
import { createTRPCClient, httpLink, type CreateTRPCClient } from "@trpc/client";
import { createBackend, type ConfigLayerInput, type KeystoneBackend } from "@keystone/backend-defaults";
import type { AnyRouter, BackendFeature, Principal } from "@keystone/backend-plugin-api";

export interface TestBackend {
  readonly backend: KeystoneBackend;
  /** A tRPC client for `pluginId`'s router (mounted at /api/<pluginId>/trpc), stamped with `persona`. */
  client<TRouter extends AnyRouter>(pluginId: string, persona: Principal): CreateTRPCClient<TRouter>;
  stop(): Promise<void>;
}

export interface BootTestBackendOptions {
  /** Plugins/modules/services to add (e.g. helloBackendPlugin, helloExtraGreetingsModule). */
  readonly features: ReadonlyArray<BackendFeature>;
  /** Plugin config sections (the harness owns `backend.*` — ephemeral port + in-memory db). */
  readonly config?: Record<string, unknown>;
  /** Ordered config overlays (federal/state/district) layered over `config`. */
  readonly configLayers?: ReadonlyArray<ConfigLayerInput>;
}

export async function bootTestBackend(options: BootTestBackendOptions): Promise<TestBackend> {
  const backend = createBackend({
    config: { ...(options.config ?? {}), backend: { port: 0, database: { path: ":memory:" } } },
    ...(options.configLayers !== undefined ? { configLayers: options.configLayers } : {}),
  });
  for (const feature of options.features) backend.add(feature);
  await backend.start();

  return {
    backend,
    client<TRouter extends AnyRouter>(pluginId: string, persona: Principal): CreateTRPCClient<TRouter> {
      // Build with inferred (concrete) types — wrapping httpLink in a function
      // generic over TRouter fights tRPC's option types — then cast the result.
      // The runtime client is router-agnostic (it just does HTTP); the caller
      // asserts the router shape via the <TRouter> type argument.
      const client = createTRPCClient({
        links: [
          httpLink({
            url: `http://localhost/api/${pluginId}/trpc`,
            fetch: async (input: unknown, init?: unknown) =>
              backend.app.fetch(new Request(input as RequestInfo | URL, init as RequestInit | undefined)),
            headers: () => ({ "x-keystone-persona": JSON.stringify(persona) }),
          }),
        ],
      });
      return client as unknown as CreateTRPCClient<TRouter>;
    },
    stop: () => backend.stop(),
  };
}

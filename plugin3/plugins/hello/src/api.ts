/**
 * The hello plugin's frontend API: a typed tRPC client, provided through an
 * ApiRef (the plugin3 DI convention — not an app-global import). The client
 * is typed end-to-end by the backend's `HelloRouter` (type-only import,
 * erased at build) and stamps every request with the active dev persona via
 * the IdentityApi, so `ctx.principal` resolves on the server.
 *
 * Components read it with `useApi(helloApiRef)` and drive it through React
 * Query (`client.status.query()`, `client.greet.mutate(...)`).
 */
import { createTRPCClient, httpLink, type CreateTRPCClient } from "@trpc/client";
import type { IdentityApi } from "@keystone/frontend-plugin-api";
import { createApiRef } from "@keystone/frontend-plugin-api";
import { HELLO_PLUGIN_ID } from "@keystone/plugin-hello-common";
import type { HelloRouter } from "@keystone/plugin-hello-backend";

export type HelloClient = CreateTRPCClient<HelloRouter>;

export function createHelloClient(identity: IdentityApi): HelloClient {
  return createTRPCClient<HelloRouter>({
    links: [
      httpLink({
        url: `/api/${HELLO_PLUGIN_ID}/trpc`,
        headers: () => ({ "x-keystone-persona": JSON.stringify(identity.getPrincipal()) }),
      }),
    ],
  });
}

export const helloApiRef = createApiRef<HelloClient>().with({ id: "plugin.hello.trpc" });

/**
 * The messages plugin's frontend API: a typed tRPC client provided through an
 * ApiRef (the plugin3 DI convention). Typed end-to-end by the backend's
 * `MessagesRouter` (type-only import, erased at build), and stamps every request
 * with the active dev persona via the IdentityApi so `ctx.principal` resolves on
 * the server (the backend owns FERPA read scoping over the conversation).
 *
 * Components read it with `useApi(messagesApiRef)` and drive it through React
 * Query (`client.getDocumentThread.query(...)`, `client.commentOnDocument.mutate(...)`).
 */
import { createTRPCClient, httpLink, type CreateTRPCClient } from "@trpc/client";
import type { IdentityApi } from "@keystone/frontend-plugin-api";
import { createApiRef } from "@keystone/frontend-plugin-api";
import { MESSAGES_PLUGIN_ID } from "@keystone/plugin-messages-core-common";
import type { MessagesRouter } from "@keystone/plugin-messages-core-backend";

export type MessagesClient = CreateTRPCClient<MessagesRouter>;

export function createMessagesClient(identity: IdentityApi): MessagesClient {
  return createTRPCClient<MessagesRouter>({
    links: [
      httpLink({
        url: `/api/${MESSAGES_PLUGIN_ID}/trpc`,
        headers: () => ({ "x-keystone-persona": JSON.stringify(identity.getPrincipal()) }),
      }),
    ],
  });
}

export const messagesApiRef = createApiRef<MessagesClient>().with({ id: "plugin.messages.trpc" });

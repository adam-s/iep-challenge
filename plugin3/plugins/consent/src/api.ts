/**
 * The consent plugin's frontend API: a typed tRPC client, provided through an
 * ApiRef (the plugin3 DI convention). Typed end-to-end by the backend's
 * `ConsentRouter` (type-only import, erased at build); stamps each request with
 * the active dev persona so `ctx.principal` resolves on the server. Components read
 * it with `useApi(consentApiRef)` and drive it through React Query.
 */
import { createTRPCClient, httpLink, type CreateTRPCClient } from "@trpc/client";
import type { IdentityApi } from "@keystone/frontend-plugin-api";
import { createApiRef } from "@keystone/frontend-plugin-api";
import { CONSENT_PLUGIN_ID } from "@keystone/plugin-consent-common";
import type { ConsentRouter } from "@keystone/plugin-consent-backend";

export type ConsentClient = CreateTRPCClient<ConsentRouter>;

export function createConsentClient(identity: IdentityApi): ConsentClient {
  return createTRPCClient<ConsentRouter>({
    links: [
      httpLink({
        url: `/api/${CONSENT_PLUGIN_ID}/trpc`,
        headers: () => ({ "x-keystone-persona": JSON.stringify(identity.getPrincipal()) }),
      }),
    ],
  });
}

export const consentApiRef = createApiRef<ConsentClient>().with({ id: "plugin.consent.trpc" });

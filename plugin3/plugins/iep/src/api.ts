/**
 * The iep plugin's frontend API: a typed tRPC client provided through an ApiRef
 * (the plugin3 DI convention). Typed end-to-end by the backend's `IepRouter`
 * (type-only import, erased at build), and stamps every request with the active
 * dev persona via the IdentityApi so `ctx.principal` resolves on the server (the
 * backend enforces the kind↔role sign gate).
 *
 * Components read it with `useApi(iepApiRef)` and drive it through React Query
 * (`client.getIep.query(...)`, `client.signAsRole.mutate(...)`).
 */
import { createTRPCClient, httpLink, type CreateTRPCClient } from "@trpc/client";
import type { IdentityApi } from "@keystone/frontend-plugin-api";
import { createApiRef } from "@keystone/frontend-plugin-api";
import { IEP_PLUGIN_ID } from "@keystone/plugin-iep-common";
import type { IepRouter } from "@keystone/plugin-iep-backend";

export type IepClient = CreateTRPCClient<IepRouter>;

export function createIepClient(identity: IdentityApi): IepClient {
  return createTRPCClient<IepRouter>({
    links: [
      httpLink({
        url: `/api/${IEP_PLUGIN_ID}/trpc`,
        headers: () => ({ "x-keystone-persona": JSON.stringify(identity.getPrincipal()) }),
      }),
    ],
  });
}

export const iepApiRef = createApiRef<IepClient>().with({ id: "plugin.iep.trpc" });

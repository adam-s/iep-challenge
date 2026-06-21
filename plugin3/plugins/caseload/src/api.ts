/**
 * The caseload plugin's frontend API: a typed tRPC client provided through an
 * ApiRef (the plugin3 DI convention). Typed end-to-end by the backend's
 * `CaseloadRouter` (type-only import, erased at build), and stamps every request
 * with the active dev persona via the IdentityApi so `ctx.principal` resolves on
 * the server (the spine reads the caller's caseload).
 *
 * Components read it with `useApi(caseloadApiRef)` and drive it through React
 * Query (`client.list.query()`).
 */
import { createTRPCClient, httpLink, type CreateTRPCClient } from "@trpc/client";
import type { IdentityApi } from "@keystone/frontend-plugin-api";
import { createApiRef } from "@keystone/frontend-plugin-api";
import { CASELOAD_PLUGIN_ID } from "@keystone/plugin-caseload-common";
import type { CaseloadRouter } from "@keystone/plugin-caseload-backend";

export type CaseloadClient = CreateTRPCClient<CaseloadRouter>;

export function createCaseloadClient(identity: IdentityApi): CaseloadClient {
  return createTRPCClient<CaseloadRouter>({
    links: [
      httpLink({
        url: `/api/${CASELOAD_PLUGIN_ID}/trpc`,
        headers: () => ({ "x-keystone-persona": JSON.stringify(identity.getPrincipal()) }),
      }),
    ],
  });
}

export const caseloadApiRef = createApiRef<CaseloadClient>().with({ id: "plugin.caseload.trpc" });

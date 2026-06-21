/**
 * The evaluation plugin's frontend API: a typed tRPC client provided through an
 * ApiRef. Typed end-to-end by the backend's `EvaluationRouter`; stamps each request
 * with the active dev persona so `ctx.principal` resolves on the server.
 */
import { createTRPCClient, httpLink, type CreateTRPCClient } from "@trpc/client";
import type { IdentityApi } from "@keystone/frontend-plugin-api";
import { createApiRef } from "@keystone/frontend-plugin-api";
import { EVALUATION_PLUGIN_ID } from "@keystone/plugin-evaluation-common";
import type { EvaluationRouter } from "@keystone/plugin-evaluation-backend";

export type EvaluationClient = CreateTRPCClient<EvaluationRouter>;

export function createEvaluationClient(identity: IdentityApi): EvaluationClient {
  return createTRPCClient<EvaluationRouter>({
    links: [
      httpLink({
        url: `/api/${EVALUATION_PLUGIN_ID}/trpc`,
        headers: () => ({ "x-keystone-persona": JSON.stringify(identity.getPrincipal()) }),
      }),
    ],
  });
}

export const evaluationApiRef = createApiRef<EvaluationClient>().with({ id: "plugin.evaluation.trpc" });

/**
 * Token ADMINISTRATION (internal tRPC at /api/public/trpc) — this is the
 * district-side credential desk, not part of the public surface. Admin-only
 * (public.tokens.manage); issuance requires an ACTIVE directory person (the
 * token acts as them — their kind + edges decide everything they can read).
 * Issue/revoke are audited; the secret appears only in the issue response.
 */
import {
  protectedProcedure,
  router,
  TRPCError,
  type AccessControlService,
  type AuditorService,
} from "@keystone/backend-plugin-api";
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import {
  IssueTokenInput,
  PRIVILEGED_TOKEN_KINDS,
  publicTokenManagePolicy,
  RevokeTokenInput,
  type PublicApiTokenView,
} from "@keystone/plugin-public-api-common";
import type { IssuedToken, TokenService } from "./tokens.js";

export interface PublicApiRouterDeps {
  readonly tokens: TokenService;
  readonly directory: DirectoryService;
  readonly accessControl: AccessControlService;
  readonly auditor: AuditorService;
}

export function createPublicApiRouter(deps: PublicApiRouterDeps) {
  const enforce = (principal: { id: string; kind: string }): void => {
    const decision = deps.accessControl.canPerform(publicTokenManagePolicy, {}, principal);
    if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
  };

  return router({
    issueToken: protectedProcedure.input(IssueTokenInput).mutation(({ ctx, input }): IssuedToken => {
      enforce(ctx.principal);
      const person = deps.directory.getPerson(input.personId);
      if (person === undefined || !person.active) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `person "${input.personId}" is not an active directory person` });
      }
      // No district-wide static credentials: administrator/auditor/system kinds
      // bypass the matter gate, so a bearer secret may never act as one. A broad
      // integration gets a dedicated staff person with explicit matter edges.
      if (PRIVILEGED_TOKEN_KINDS.has(person.kind)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `tokens may not act as a "${person.kind}" — bind the token to a person whose access comes from matter edges`,
        });
      }
      const expiresAt = new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000).toISOString();
      const issued = deps.tokens.issue(input.personId, input.label, ctx.principal.id, expiresAt);
      deps.auditor.emit({
        channel: "public",
        action: "token_issued",
        principalId: ctx.principal.id,
        targetId: issued.view.id,
        payload: { personId: input.personId, label: input.label, expiresAt },
      });
      return issued;
    }),

    revokeToken: protectedProcedure.input(RevokeTokenInput).mutation(({ ctx, input }): { readonly ok: true } => {
      enforce(ctx.principal);
      if (!deps.tokens.revoke(input.tokenId)) {
        throw new TRPCError({ code: "NOT_FOUND", message: `token "${input.tokenId}" not found` });
      }
      deps.auditor.emit({
        channel: "public",
        action: "token_revoked",
        principalId: ctx.principal.id,
        targetId: input.tokenId,
      });
      return { ok: true };
    }),

    listTokens: protectedProcedure.query(({ ctx }): readonly PublicApiTokenView[] => {
      enforce(ctx.principal);
      return deps.tokens.list();
    }),
  });
}

export type PublicApiRouter = ReturnType<typeof createPublicApiRouter>;

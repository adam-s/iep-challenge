/**
 * The tRPC base every plugin's `-backend` builds its router on. Replaces
 * plugin2's `defineServerAction` (typed input + cross-plugin deps) with
 * end-to-end-typed tRPC procedures between the Vite SPA and the Hono backend.
 *
 * The request-scoped context carries only the resolved `principal` (the auth
 * service fills it). Services (database, accessControl, auditor, …) are NOT
 * in the context — a plugin injects them via `registerInit({ deps })` and
 * closes its router over them. `protectedProcedure` is the one shared
 * middleware (requires a principal); policy enforcement happens in the
 * resolver via the injected accessControl service (it can be lifted to a
 * per-procedure middleware once edge-loading lands).
 */
import { initTRPC, TRPCError } from "@trpc/server";
import type { Principal } from "@keystone/rights";

export interface TrpcContext {
  readonly principal: Principal | undefined;
}

const t = initTRPC.context<TrpcContext>().create();

export const router = t.router;
export const mergeRouters = t.mergeRouters;
export const publicProcedure = t.procedure;

/** Requires an authenticated principal; narrows `ctx.principal` to defined. */
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (ctx.principal === undefined) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "no principal on request" });
  }
  return next({ ctx: { principal: ctx.principal } });
});

export { TRPCError };
export type { AnyRouter } from "@trpc/server";

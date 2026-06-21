/**
 * withWriteRoute — collapses the parse + persona/tenant/edges + canPerform
 * + transaction + audit ceremony every state-changing API route runs.
 *
 * The route handler receives a single context with the parsed body, the
 * acting persona, a tx-bound `audit()` and an `authorize()` gate. The
 * wrapper opens a transaction so audit commits with the data write — no
 * audit drift if the data row succeeds and the audit insert later fails.
 *
 * Denied audits are written outside the transaction (so they survive even
 * if the request rolls back) via recordDeniedAttempt().
 */

import { NextRequest, NextResponse } from "next/server";
import type { ZodSchema, infer as zInfer } from "zod";
import { getDb } from "@/db/client";
import { getActingPersona } from "@/lib/rights/persona";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getTenantStoredEdges } from "@/db/queries/edges";
import { canPerform, type ActionKind } from "@/lib/rights/can-perform";
import {
  recordAudit,
  recordDeniedAttempt,
  type DbOrTx,
  type RecordAuditInput,
  type RecordAuditResult,
} from "@/lib/audit";
import type { ActingPersona, GraphEdge, NodeKind } from "@/types/graph";
import { DEBUG } from "@/lib/debug";

/** Subset of RecordAuditInput a handler supplies; tenantId + actor come from ctx. */
export type AuditPayload = Omit<RecordAuditInput, "tenantId" | "actorPersonId">;

/** Returns `null` on allow, or a 403 NextResponse on deny (already audited). */
export type AuthorizeFn = (
  action: ActionKind,
  resource: { kind: NodeKind; id: string },
) => Promise<NextResponse | null>;

export interface WriteRouteContext<TBody> {
  tx: DbOrTx;
  body: TBody;
  persona: ActingPersona;
  tenantId: string;
  edges: GraphEdge[];
  /**
   * Run canPerform; on deny, returns a 403 response and writes a `*.denied`
   * audit row. The handler must early-return that response.
   *
   *     const denied = await authorize(action, { kind: "...", id: "..." });
   *     if (denied) return denied;
   */
  authorize: AuthorizeFn;
  /** Record an audit row + optional domain_event, bound to the transaction. */
  audit: (input: AuditPayload) => Promise<RecordAuditResult>;
}

export type WriteRouteHandler<TBody> = (
  ctx: WriteRouteContext<TBody>,
) => Promise<NextResponse | object>;

export interface WriteRouteOptions<TSchema extends ZodSchema> {
  schema: TSchema;
  handler: WriteRouteHandler<zInfer<TSchema>>;
  /** Override default request-id propagation. Reads `x-request-id` header by default. */
  requestId?: (req: NextRequest) => string | undefined;
}

/**
 * Wrap a Next.js route handler with the standard write-ceremony.
 * Static routes: `export const POST = withWriteRoute({ schema, handler });`.
 * Dynamic routes (e.g. /api/notices/[id]) wrap inside the function so the
 * params closure is available; the wrapper still owns parse/audit/tx.
 */
export function withWriteRoute<TSchema extends ZodSchema>(
  opts: WriteRouteOptions<TSchema>,
) {
  return async (req: NextRequest): Promise<NextResponse> => {
    const json = await req.json().catch(() => ({}));
    const parsed = opts.schema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "invalid body", details: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const body = parsed.data as zInfer<TSchema>;
    const requestId =
      opts.requestId?.(req) ??
      req.headers.get("x-request-id") ??
      undefined;

    const tenantId = await getActiveTenantId();
    const persona = await getActingPersona();
    const edges = await getTenantStoredEdges(tenantId);

    const db = getDb();

    // Closure capturing the resource for the most recent `authorize()` call,
    // so we can write a `.denied` audit even though the resource shape varies
    // by ActionKind.
    let denialResponse: NextResponse | null = null;

    const result = await db.transaction(async (tx) => {
      const audit = (input: AuditPayload) =>
        recordAudit(tx, {
          ...input,
          tenantId,
          actorPersonId: persona.personId,
          requestId: input.requestId ?? requestId,
        });

      const authorize: AuthorizeFn = async (action, resource) => {
        const decision = canPerform(persona, action, { edges });
        if (decision.ok) return null;
        // Write the denied audit OUTSIDE the tx so it survives the rollback
        // we're about to trigger by returning early.
        await recordDeniedAttempt({
          tenantId,
          actorPersonId: persona.personId,
          action: action.kind,
          resourceKind: resource.kind,
          resourceId: resource.id,
          reason: decision.reason,
          requestId,
        });
        const resp = NextResponse.json(
          { error: "forbidden", reason: decision.reason },
          { status: 403 },
        );
        denialResponse = resp;
        return resp;
      };

      const handlerResult = await opts.handler({
        tx,
        body,
        persona,
        tenantId,
        edges,
        authorize,
        audit,
      });

      // If the handler returned the denial response, roll back any tx work
      // (there should be none, but be safe) and surface the response.
      if (denialResponse && handlerResult === denialResponse) {
        // Drizzle rolls back when the callback throws.
        throw new RouteEarlyReturn(denialResponse);
      }
      return handlerResult;
    }).catch((err: unknown) => {
      if (err instanceof RouteEarlyReturn) return err.response;
      throw err;
    });

    if (result instanceof NextResponse) return result;
    // Handlers also sometimes return a plain Response (validation 422, 404,
    // etc.) cast to `unknown as object`. Surface those with their original
    // status + body instead of stringifying the Response wrapper to `{}`.
    if (result instanceof Response) {
      const body = await result.text();
      return new NextResponse(body, {
        status: result.status,
        headers: result.headers,
      });
    }
    return NextResponse.json(result);
  };
}

class RouteEarlyReturn extends Error {
  constructor(public response: NextResponse) {
    super("route early return");
    this.name = "RouteEarlyReturn";
  }
}

/** Convenience: throw the parsed response from a handler if it represents an error condition the wrapper should rethrow rather than commit. */
export function badRequest(message: string, details?: unknown): NextResponse {
  DEBUG("api", "bad-request", () => ({ message, details }));
  return NextResponse.json({ error: message, details }, { status: 400 });
}

export function notFound(message = "not found"): NextResponse {
  return NextResponse.json({ error: message }, { status: 404 });
}

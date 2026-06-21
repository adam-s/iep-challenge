/**
 * Pure policy DSL evaluator (Tranche H.1).
 *
 * H.1 ships two leaf forms — `role` and `edge` — plus the reference
 * syntax `$persona.<field>` / `$target.<field>`. H.2 adds the
 * combinators `any`, `all`, `not`, `equals`. Keeping the evaluator
 * pure (no DB / no async) lets the boot validator walk the same tree
 * shape statically.
 */
import type {
  AccessEdge,
  AccessPrincipal,
  CanResult,
  PolicyDef,
  PolicyExpression,
} from "@plugin/core";

export interface EvaluationContext {
  readonly principal: AccessPrincipal;
  readonly target: Readonly<Record<string, unknown>>;
  readonly edges: readonly AccessEdge[];
}

/**
 * Evaluate a policy against the current context. Returns `{ ok: true }`
 * if the policy passes; `{ ok: false, reason, policyId }` otherwise.
 *
 * NEVER throws. Malformed expressions (null, non-object, missing form
 * key, missing fields on the form) FAIL CLOSED — they return ok:false
 * with a reason like "policy denied (malformed expression)". The boot
 * validator should have caught structural issues at register time, so
 * a malformed expression at runtime is a framework bug or a hand-rolled
 * call that bypassed the validator. Either way, denial is the safer
 * outcome than a throw — a throw would propagate up to the caller as
 * an unhandled exception, potentially turning a 4xx-ish authorization
 * miss into a 5xx server error.
 *
 * (Previous doc claimed "throws on malformed" — that was stale. The
 * code has always failed closed; the doc was wrong.)
 */
export function evaluatePolicy(
  policy: PolicyDef,
  ctx: EvaluationContext,
): CanResult {
  const passed = evaluate(policy.requires, ctx);
  if (passed) return { ok: true };
  return {
    ok: false,
    reason: explainFailure(policy.requires, ctx),
    policyId: policy.id,
  };
}

function evaluate(expr: PolicyExpression, ctx: EvaluationContext): boolean {
  if (expr === null || typeof expr !== "object") {
    // Malformed expression — fail closed. The boot validator
    // should have rejected this; the runtime check is the belt.
    return false;
  }
  // hasOwnProperty (NOT `"key" in expr`): the `in` operator
  // walks the prototype chain, so an inherited `role` or `edge`
  // key would match. Forces own-key check.
  if (Object.prototype.hasOwnProperty.call(expr, "role")) {
    const e = expr as { role: unknown };
    if (typeof e.role !== "string") return false;
    return ctx.principal.kind === e.role;
  }
  if (Object.prototype.hasOwnProperty.call(expr, "edge")) {
    const e = expr as { edge: unknown };
    if (e.edge === null || typeof e.edge !== "object") return false;
    const edge = e.edge as {
      predicate?: unknown;
      subject?: unknown;
      object?: unknown;
    };
    if (
      typeof edge.predicate !== "string" ||
      typeof edge.subject !== "string" ||
      typeof edge.object !== "string"
    ) {
      return false;
    }
    const subject = resolveRef(edge.subject, ctx);
    const object = resolveRef(edge.object, ctx);
    if (subject === undefined || object === undefined) return false;
    return ctx.edges.some(
      (eg) =>
        eg.predicate === edge.predicate &&
        eg.subjectId === subject &&
        eg.objectId === object,
    );
  }
  // H.2: combinators. `any` is OR; `all` is AND. Empty children
  // arrays should have been rejected at boot; if they slip through
  // the runtime falls back to the math definition (any=false,
  // all=true) which is harmless for `all` and fail-closed for `any`.
  if (Object.prototype.hasOwnProperty.call(expr, "any")) {
    const e = expr as { any: unknown };
    if (!Array.isArray(e.any)) return false;
    for (const child of e.any) {
      if (evaluate(child as PolicyExpression, ctx)) return true;
    }
    return false;
  }
  if (Object.prototype.hasOwnProperty.call(expr, "all")) {
    const e = expr as { all: unknown };
    if (!Array.isArray(e.all)) return false;
    for (const child of e.all) {
      if (!evaluate(child as PolicyExpression, ctx)) return false;
    }
    return true;
  }
  // Unknown expression shape — fail closed.
  return false;
}

/**
 * Render a short reason string explaining why an expression failed.
 * Used in the denial audit row and the `CanResult.reason` returned
 * to callers — surfaces enough detail for an investigator to find
 * the missing edge / wrong role without exposing principal data.
 */
function explainFailure(
  expr: PolicyExpression,
  ctx: EvaluationContext,
): string {
  if (expr === null || typeof expr !== "object") {
    return "policy denied (malformed expression)";
  }
  if (Object.prototype.hasOwnProperty.call(expr, "role")) {
    const e = expr as { role: unknown };
    return `requires role "${String(e.role)}"; principal is "${ctx.principal.kind}"`;
  }
  if (Object.prototype.hasOwnProperty.call(expr, "edge")) {
    const e = expr as { edge: unknown };
    if (e.edge === null || typeof e.edge !== "object") {
      return "policy denied (malformed edge expression)";
    }
    const edge = e.edge as {
      predicate?: unknown;
      subject?: unknown;
      object?: unknown;
    };
    const subject =
      typeof edge.subject === "string" ? resolveRef(edge.subject, ctx) : "?";
    const object =
      typeof edge.object === "string" ? resolveRef(edge.object, ctx) : "?";
    return `requires edge ${String(edge.predicate)}(${subject ?? "?"}, ${object ?? "?"})`;
  }
  if (Object.prototype.hasOwnProperty.call(expr, "any")) {
    const e = expr as { any: unknown };
    if (!Array.isArray(e.any)) {
      return "policy denied (malformed any expression)";
    }
    const reasons = e.any.map((child) =>
      explainFailure(child as PolicyExpression, ctx),
    );
    return `requires any of: [${reasons.join(" | ")}]`;
  }
  if (Object.prototype.hasOwnProperty.call(expr, "all")) {
    const e = expr as { all: unknown };
    if (!Array.isArray(e.all)) {
      return "policy denied (malformed all expression)";
    }
    // Find the first failing child so the audit row points at the
    // specific gate that blocked the request.
    for (const child of e.all) {
      if (!evaluate(child as PolicyExpression, ctx)) {
        return `requires all of: first failure: ${explainFailure(child as PolicyExpression, ctx)}`;
      }
    }
    return "policy denied (all-expression evaluated true but caller still failed)";
  }
  return "policy denied (unknown expression shape)";
}

/**
 * Resolve a DSL reference to its concrete string value.
 *
 *   `$persona.<field>` → ctx.principal[field]
 *   `$target.<field>`  → ctx.target[field]
 *   anything else      → returned as-is (literal)
 *
 * Returns `undefined` when a referenced path doesn't exist. The boot
 * validator rejects `$target.X` references that aren't in the
 * action's `targetShape`, so an `undefined` here is a missing value
 * at runtime (e.g. normalize returned a partial bag) — fails the
 * policy without crashing.
 */
function resolveRef(
  ref: string,
  ctx: EvaluationContext,
): string | undefined {
  if (ref.startsWith("$persona.")) {
    const field = ref.slice("$persona.".length);
    if (field === "personId") return ctx.principal.personId;
    if (field === "kind") return ctx.principal.kind;
    return undefined;
  }
  if (ref.startsWith("$target.")) {
    const field = ref.slice("$target.".length);
    const value = ctx.target[field];
    return typeof value === "string" ? value : undefined;
  }
  return ref;
}

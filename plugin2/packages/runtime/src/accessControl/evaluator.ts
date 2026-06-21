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

// Three-valued (Kleene) result. A leaf that cannot be decided because a
// referenced field is ABSENT resolves to "unknown" — distinct from a
// definite false. This is the security default: `not(<unknown>)` stays
// "unknown" (→ deny) instead of inverting a missing field into a grant
// (the old fail-OPEN, e.g. `not(equals($target.state, "draft"))` granting
// when state was absent). Malformed expressions (author error) are a hard
// false, not "unknown".
type Tri = true | false | "unknown";

// Public entry: anything but a definite `true` denies — so "unknown"
// (undecidable / missing field) fails CLOSED.
function evaluate(expr: PolicyExpression, ctx: EvaluationContext): boolean {
  return evaluateTri(expr, ctx) === true;
}

function evaluateTri(expr: PolicyExpression, ctx: EvaluationContext): Tri {
  if (expr === null || typeof expr !== "object") {
    return false;
  }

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
    // Unresolved subject/object ref → undecidable, not false: a missing
    // field must not become a grant under `not`.
    if (subject === undefined || object === undefined) return "unknown";
    return ctx.edges.some(
      (eg) =>
        eg.predicate === edge.predicate &&
        eg.subjectId === subject &&
        eg.objectId === object,
    );
  }

  // Kleene OR: a definite true wins; else "unknown" if any child is
  // undecidable; else false.
  if (Object.prototype.hasOwnProperty.call(expr, "any")) {
    const e = expr as { any: unknown };
    if (!Array.isArray(e.any)) return false;
    let sawUnknown = false;
    for (const child of e.any) {
      const r = evaluateTri(child as PolicyExpression, ctx);
      if (r === true) return true;
      if (r === "unknown") sawUnknown = true;
    }
    return sawUnknown ? "unknown" : false;
  }
  // Kleene AND: a definite false wins; else "unknown" if any child is
  // undecidable; else true.
  if (Object.prototype.hasOwnProperty.call(expr, "all")) {
    const e = expr as { all: unknown };
    if (!Array.isArray(e.all)) return false;
    let sawUnknown = false;
    for (const child of e.all) {
      const r = evaluateTri(child as PolicyExpression, ctx);
      if (r === false) return false;
      if (r === "unknown") sawUnknown = true;
    }
    return sawUnknown ? "unknown" : true;
  }
  if (Object.prototype.hasOwnProperty.call(expr, "not")) {
    const e = expr as { not: unknown };
    if (e.not === null || typeof e.not !== "object") return false;
    const r = evaluateTri(e.not as PolicyExpression, ctx);
    // not(unknown) stays unknown — the field is still absent, so the
    // negation is no more decidable than the inner predicate.
    if (r === "unknown") return "unknown";
    return !r;
  }
  if (Object.prototype.hasOwnProperty.call(expr, "equals")) {
    const e = expr as { equals: unknown };
    if (e.equals === null || typeof e.equals !== "object") return false;
    const eq = e.equals as { left?: unknown; right?: unknown };
    if (typeof eq.left !== "string" || typeof eq.right !== "string") {
      return false;
    }
    const left = resolveRef(eq.left, ctx);
    const right = resolveRef(eq.right, ctx);
    if (left === undefined || right === undefined) return "unknown";
    return left === right;
  }

  return false;
}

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

    for (const child of e.all) {
      if (!evaluate(child as PolicyExpression, ctx)) {
        return `requires all of: first failure: ${explainFailure(child as PolicyExpression, ctx)}`;
      }
    }
    return "policy denied (all-expression evaluated true but caller still failed)";
  }
  if (Object.prototype.hasOwnProperty.call(expr, "not")) {
    const e = expr as { not: unknown };
    if (e.not === null || typeof e.not !== "object") {
      return "policy denied (malformed not expression)";
    }
    return `denied because: NOT(${describeShallow(e.not as PolicyExpression, ctx)})`;
  }
  if (Object.prototype.hasOwnProperty.call(expr, "equals")) {
    const e = expr as { equals: unknown };
    if (e.equals === null || typeof e.equals !== "object") {
      return "policy denied (malformed equals expression)";
    }
    const eq = e.equals as { left?: unknown; right?: unknown };
    if (typeof eq.left !== "string" || typeof eq.right !== "string") {
      return "policy denied (malformed equals expression)";
    }
    return `requires ${eq.left} == ${eq.right} (resolved: "${String(resolveRef(eq.left, ctx))}" vs "${String(resolveRef(eq.right, ctx))}")`;
  }
  return "policy denied (unknown expression shape)";
}

function describeShallow(
  expr: PolicyExpression,
  ctx: EvaluationContext,
): string {
  if (expr === null || typeof expr !== "object") return "?";
  if (Object.prototype.hasOwnProperty.call(expr, "role")) {
    return `role(${String((expr as { role: unknown }).role)})`;
  }
  if (Object.prototype.hasOwnProperty.call(expr, "edge")) {
    const e = (expr as { edge: { predicate?: unknown } }).edge;
    return `edge(${String(e.predicate)})`;
  }
  if (Object.prototype.hasOwnProperty.call(expr, "equals")) {
    const eq = (expr as { equals: { left?: unknown; right?: unknown } })
      .equals;
    if (typeof eq.left === "string" && typeof eq.right === "string") {
      return `equals(${eq.left}, ${eq.right}) [resolved: ${String(resolveRef(eq.left, ctx))} vs ${String(resolveRef(eq.right, ctx))}]`;
    }
    return "equals(?, ?)";
  }
  if (Object.prototype.hasOwnProperty.call(expr, "any")) return "any(…)";
  if (Object.prototype.hasOwnProperty.call(expr, "all")) return "all(…)";
  if (Object.prototype.hasOwnProperty.call(expr, "not")) return "not(…)";
  return "?";
}

export function subjectsForPolicy(
  expr: PolicyExpression,
  ctx: { readonly principal: AccessPrincipal; readonly target: Readonly<Record<string, unknown>> },
): readonly string[] | null {
  const found = new Set<string>();
  let abort = false;
  const walk = (e: PolicyExpression): void => {
    if (abort || e === null || typeof e !== "object") return;
    if (Object.prototype.hasOwnProperty.call(e, "edge")) {
      const edge = (e as { edge: { subject?: unknown } }).edge;
      if (edge === null || typeof edge !== "object") return;
      const subjectRef = edge.subject;
      if (typeof subjectRef !== "string") {
        abort = true;
        return;
      }
      const resolved = resolveRef(subjectRef, ctx);
      if (resolved === undefined) {
        abort = true;
        return;
      }
      found.add(resolved);
      return;
    }
    if (Object.prototype.hasOwnProperty.call(e, "any")) {
      const arr = (e as { any: unknown }).any;
      if (Array.isArray(arr)) arr.forEach((c) => walk(c as PolicyExpression));
      return;
    }
    if (Object.prototype.hasOwnProperty.call(e, "all")) {
      const arr = (e as { all: unknown }).all;
      if (Array.isArray(arr)) arr.forEach((c) => walk(c as PolicyExpression));
      return;
    }
    if (Object.prototype.hasOwnProperty.call(e, "not")) {
      const child = (e as { not: unknown }).not;
      if (child !== null && typeof child === "object") {
        walk(child as PolicyExpression);
      }
      return;
    }
  };
  walk(expr);
  if (abort) return null;
  return [...found];
}

export function policyReadsEdges(expr: PolicyExpression): boolean {
  if (expr === null || typeof expr !== "object") return false;
  if (Object.prototype.hasOwnProperty.call(expr, "edge")) return true;
  if (Object.prototype.hasOwnProperty.call(expr, "any")) {
    const e = expr as { any: unknown };
    if (!Array.isArray(e.any)) return false;
    return e.any.some((c) => policyReadsEdges(c as PolicyExpression));
  }
  if (Object.prototype.hasOwnProperty.call(expr, "all")) {
    const e = expr as { all: unknown };
    if (!Array.isArray(e.all)) return false;
    return e.all.some((c) => policyReadsEdges(c as PolicyExpression));
  }
  if (Object.prototype.hasOwnProperty.call(expr, "not")) {
    const e = expr as { not: unknown };
    if (e.not === null || typeof e.not !== "object") return false;
    return policyReadsEdges(e.not as PolicyExpression);
  }
  return false;
}

function resolveRef(
  ref: string,
  ctx: {
    readonly principal: AccessPrincipal;
    readonly target: Readonly<Record<string, unknown>>;
  },
): string | undefined {
  if (ref.startsWith("$persona.")) {
    const field = ref.slice("$persona.".length);

    
    
    if (field === "personId" || field === "id") return ctx.principal.personId;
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

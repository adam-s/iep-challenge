/**
 * @keystone/rights — the isomorphic access-control core.
 *
 * A `Policy` is a named expression over the request's `Principal` (who is
 * asking) and `target` (what they're asking about). `evaluate` is
 * **3-valued (Kleene)**: a reference that's absent resolves to `unknown`,
 * never silently to `false` — so `not(absent)` stays `unknown`, and the
 * top-level decision **fails closed** (deny) rather than inverting a
 * missing field into a grant. This is the red-team hardening from plugin2
 * (`evaluator.ts`) preserved.
 *
 * The same evaluator runs in two places, by design:
 *   - backend → enforce (the 403),
 *   - frontend → afford (show/hide the affordance).
 */

export interface Principal {
  readonly id: string;
  /** persona kind: e.g. "administrator" | "case-manager" | "family" | "guest". */
  readonly kind: string;
}

/**
 * A relationship edge between two parties (or a party and a record), e.g.
 * `{ predicate: "directory.GUARDIAN_OF", subject: "p-pat", object: "m-9" }`.
 * The directory owns these; an evaluation is handed the set relevant to the
 * (principal, target) being decided.
 */
export interface Edge {
  readonly predicate: string;
  readonly subject: string;
  readonly object: string;
}

/** The data a policy is evaluated against. */
export interface EvalContext {
  readonly principal: Principal;
  readonly target: Readonly<Record<string, unknown>>;
  /**
   * Relationship edges loaded for THIS evaluation (typically every edge whose
   * subject is the principal, scoped to the target). `undefined` means "edges
   * were not loaded" — an `edge(...)` check then resolves to `unknown` →
   * fail-closed deny, NOT a silent `false`. A present-but-empty array means
   * "edges loaded, none matched" → a decided `false`. That distinction is the
   * whole point: forgetting to load edges denies safely instead of looking
   * like a definite no-such-relationship.
   */
  readonly edges?: ReadonlyArray<Edge>;
}

/** A reference to a value in the eval context. */
export type Ref =
  | { readonly var: "principal"; readonly path: "id" | "kind" }
  | { readonly var: "target"; readonly path: string };

/** Policy expression AST. */
export type Expr =
  | { readonly kindIn: ReadonlyArray<string> }
  | { readonly equals: readonly [Ref, Ref | string] }
  | {
      readonly edge: {
        readonly predicate: string;
        readonly subject: Ref | string;
        readonly object: Ref | string;
      };
    }
  | { readonly all: ReadonlyArray<Expr> }
  | { readonly any: ReadonlyArray<Expr> }
  | { readonly not: Expr };

export interface Policy {
  readonly name: string;
  readonly requires: Expr;
}

export interface Decision {
  readonly allowed: boolean;
  readonly reason?: string;
}

// ── builders (so policy declarations read like prose) ──────────────────────
export const principalKind: Ref = { var: "principal", path: "kind" };
export const principalId: Ref = { var: "principal", path: "id" };
export const target = (path: string): Ref => ({ var: "target", path });

export const kindIn = (...kinds: string[]): Expr => ({ kindIn: kinds });
export const equals = (left: Ref, right: Ref | string): Expr => ({ equals: [left, right] });
/**
 * Require a relationship edge `predicate(subject, object)` to exist in the
 * evaluation's loaded edge set. `subject`/`object` are usually Refs
 * (`principalId`, `target("matterId")`); a plain string is a literal id.
 *   edge("directory.GUARDIAN_OF", principalId, target("matterId"))
 */
export const edge = (predicate: string, subject: Ref | string, object: Ref | string): Expr => ({
  edge: { predicate, subject, object },
});
export const all = (...of: Expr[]): Expr => ({ all: of });
export const any = (...of: Expr[]): Expr => ({ any: of });
export const not = (expr: Expr): Expr => ({ not: expr });

export const policy = (name: string, requires: Expr): Policy => ({ name, requires });

// ── 3-valued evaluation ────────────────────────────────────────────────────
type Kleene = true | false | "unknown";

function resolve(ref: Ref, ctx: EvalContext): string | undefined {
  if (ref.var === "principal") return ctx.principal[ref.path];
  return scalarToString(ctx.target[ref.path]);
}

/** Resolve an operand that is either a Ref (dynamic) or a literal string. */
function resolveOperand(op: Ref | string, ctx: EvalContext): string | undefined {
  return typeof op === "string" ? op : resolve(op, ctx);
}

/**
 * Coerce a comparable scalar to a string so `equals` works on number/boolean
 * target attributes (e.g. `version: 3` vs "3") instead of silently resolving
 * to `undefined` → `unknown` → a reasonless deny. Non-scalars (objects, arrays,
 * null, undefined) stay `undefined` → `unknown` (still fail-closed).
 */
function scalarToString(v: unknown): string | undefined {
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean" || typeof v === "bigint") return String(v);
  return undefined;
}

function evalExpr(expr: Expr, ctx: EvalContext): Kleene {
  if ("kindIn" in expr) {
    return expr.kindIn.includes(ctx.principal.kind);
  }
  if ("equals" in expr) {
    const [l, r] = expr.equals;
    const lv = resolve(l, ctx);
    const rv = typeof r === "string" ? r : resolve(r, ctx);
    if (lv === undefined || rv === undefined) return "unknown";
    return lv === rv;
  }
  if ("edge" in expr) {
    const subject = resolveOperand(expr.edge.subject, ctx);
    const object = resolveOperand(expr.edge.object, ctx);
    // Either endpoint unresolved (missing field) → undecidable.
    if (subject === undefined || object === undefined) return "unknown";
    // Edges not loaded for this evaluation → undecidable (fail-closed), NOT a
    // definite "no such edge". A present array decides true/false.
    if (ctx.edges === undefined) return "unknown";
    return ctx.edges.some(
      (e) => e.predicate === expr.edge.predicate && e.subject === subject && e.object === object,
    );
  }
  if ("not" in expr) {
    const v = evalExpr(expr.not, ctx);
    return v === "unknown" ? "unknown" : !v;
  }
  if ("all" in expr) {
    // Kleene AND: false dominates; unknown beats true.
    let acc: Kleene = true;
    for (const e of expr.all) {
      const v = evalExpr(e, ctx);
      if (v === false) return false;
      if (v === "unknown") acc = "unknown";
    }
    return acc;
  }
  // any — Kleene OR: true dominates; unknown beats false.
  let acc: Kleene = false;
  for (const e of expr.any) {
    const v = evalExpr(e, ctx);
    if (v === true) return true;
    if (v === "unknown") acc = "unknown";
  }
  return acc;
}

/** Evaluate a policy. Anything but a definite `true` is a **deny** (fail-closed). */
export function evaluate(p: Policy, ctx: EvalContext): Decision {
  const v = evalExpr(p.requires, ctx);
  if (v === true) return { allowed: true };
  return {
    allowed: false,
    reason: v === "unknown" ? `${p.name}: undecidable (missing data) — denied` : `${p.name}: denied`,
  };
}

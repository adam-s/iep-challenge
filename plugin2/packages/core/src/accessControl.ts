/**
 * Access-control contract — folded into `@plugin/core` because every
 * server action goes through it (Tranche H, D-0048).
 *
 * The framework owns the SHAPE of access control:
 *   - Plugin/module manifests declare access vocabulary
 *     (`contributes.accessControl`).
 *   - Server actions declare a `policy` reference + a static
 *     `targetShape` the policy expression validates against.
 *   - The runtime holds the merged access model + the canonical
 *     `accessControlApiRef` impl.
 *
 * Plugins and modules CONTRIBUTE access vocabulary; they never
 * implement access decisions themselves. Conversely the framework
 * declares NO vocabulary — every persona kind / predicate / policy
 * in a running host comes from plugin contributions. Vocabulary is
 * pure in-memory data assembled from manifests at host construction.
 *
 * H.1 ships a small DSL (`role` + `edge`). Subsequent tranches
 * expand to `any` / `all` / `not` / `equals`. The expression tree
 * is plain JSON-shaped data so it can be validated, snapshotted,
 * and serialized across the wire.
 */
import { createApiRef } from "./apiRef.js";
import { humanizeIdentifier } from "./humanizeIdentifier.js";

 
export interface NodeKindDef {
  readonly id: string;
  readonly description?: string;
}

export interface PersonaKindDef {
  readonly id: string;
  readonly description?: string;
}

export interface PredicateDef {
  readonly id: string;
  readonly subjectKind: string;
  readonly objectKind: string;
   
  readonly temporal?: boolean;
  readonly description?: string;
}

export interface EdgeProjectionDef {
  readonly predicate: string | { readonly fromColumn: string };
  readonly from: string;
  readonly subject: string;
  readonly object: string;
   
  readonly validityStart?: string;
  readonly validityEnd?: string;
}

export type PolicyExpression =
  | { readonly role: string }
  | {
      readonly edge: {
        readonly predicate: string;
        readonly subject: string;
        readonly object: string;
      };
    }
   
  | { readonly any: ReadonlyArray<PolicyExpression> }
  | { readonly all: ReadonlyArray<PolicyExpression> }
  | { readonly not: PolicyExpression }
   
  | {
      readonly equals: {
        readonly left: string;
        readonly right: string;
      };
    };

export interface PolicyDef {
  readonly id: string;
  readonly floor?: boolean;
  readonly requires: PolicyExpression;
   
  readonly scope?: "action" | "read";
}

export interface AccessControlContributions {
  readonly personaKinds?: ReadonlyArray<PersonaKindDef>;
  readonly nodeKinds?: ReadonlyArray<NodeKindDef>;
  readonly predicates?: ReadonlyArray<PredicateDef>;
  readonly edgeProjections?: ReadonlyArray<EdgeProjectionDef>;
  readonly policies?: ReadonlyArray<PolicyDef>;
}

 
export type PolicyRef =
  | string
  | { readonly kind: "open"; readonly reason: string };

export type TargetShape = Readonly<Record<string, "string" | "number" | "boolean">>;

 
export interface AccessPrincipal {
  readonly personId: string;
  readonly kind: string;
}

export interface AccessEdge {
  readonly predicate: string;
  readonly subjectKind: string;
  readonly subjectId: string;
  readonly objectKind: string;
  readonly objectId: string;
  readonly startAt?: string | null;
  readonly endAt?: string | null;
}

export type CanResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason: string;
      readonly policyId: string;
    };

export interface AccessControlApi {
   
  canPerform(
    action: string,
    target: Readonly<Record<string, unknown>>,
    principal: AccessPrincipal,
  ): Promise<CanResult>;
   
  canRead(
    policyId: string,
    target: Readonly<Record<string, unknown>>,
    principal: AccessPrincipal,
  ): Promise<CanResult>;
   
  filterReadable<T>(
    policyId: string,
    items: readonly T[],
    principal: AccessPrincipal,
    resolveTarget: (item: T) => Readonly<Record<string, unknown>>,
  ): Promise<readonly T[]>;

  // Visibility matrix for MANY principals over one item list, with the
  // edge table loaded ONCE (then evaluated per principal/item in memory) —
  // instead of one filterReadable (one edge-load) per principal. Returns a
  // map keyed by principal.personId to that principal's readable subset.
  filterReadableForPrincipals<T>(
    policyId: string,
    items: readonly T[],
    principals: readonly AccessPrincipal[],
    resolveTarget: (item: T) => Readonly<Record<string, unknown>>,
  ): Promise<ReadonlyMap<string, readonly T[]>>;

  loadActiveEdges(): Promise<readonly AccessEdge[]>;
}

export const accessControlApiRef = createApiRef<AccessControlApi>({
  id: "core.accessControl",
});

 
export function describePolicy(expr: PolicyExpression): string {
  if ("role" in expr) {
    return `Requires ${humanizeIdentifier(expr.role)} role`;
  }
  if ("edge" in expr) {
    return `Requires ${expr.edge.predicate} edge from ${expr.edge.subject} to ${expr.edge.object}`;
  }
  if ("any" in expr) {
    if (expr.any.length === 0) return "Always denied (empty any)";
    return expr.any.map(describePolicy).join(" or ");
  }
  if ("all" in expr) {
    if (expr.all.length === 0) return "Always allowed (empty all)";
    return expr.all.map(describePolicy).join(" and ");
  }
  if ("not" in expr) {
    return `not (${describePolicy(expr.not)})`;
  }
  if ("equals" in expr) {
    return `${expr.equals.left} equals ${expr.equals.right}`;
  }
  return "Unknown policy form";
}


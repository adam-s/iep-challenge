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

// ----------------------------------------------------------------------
// Vocabulary contributed by plugin / module manifests
// ----------------------------------------------------------------------

/**
 * A domain node kind — the abstract shape of things predicates
 * connect. Examples: `person`, `meeting`, `student`, `pwn`. Declared
 * by the plugin that owns the concept.
 */
export interface NodeKindDef {
  readonly id: string;
  readonly description?: string;
}

/**
 * A persona kind — an application-level principal classification.
 * `PersonaKind` is intentionally NOT a closed union in core; plugins
 * declare which kinds exist via `contributes.accessControl.personaKinds`
 * (D-0050).
 */
export interface PersonaKindDef {
  readonly id: string;
  readonly description?: string;
}

/**
 * A typed edge label in the access graph. Every stored or projected
 * edge carries a predicate id; policies reference predicates by id.
 *
 * `subjectKind` and `objectKind` are `NodeKindDef.id` values; the
 * boot-time validator rejects predicates whose kinds aren't declared.
 */
export interface PredicateDef {
  readonly id: string;
  readonly subjectKind: string;
  readonly objectKind: string;
  /** Whether edges of this predicate carry start/end timestamps. */
  readonly temporal?: boolean;
  readonly description?: string;
}

/**
 * An edge projection — synthesize edges of a given predicate from a
 * plugin's existing table. Avoids double-bookkeeping for relationships
 * already encoded in domain tables.
 *
 * `from` is the SQL table name (matches `getTableName(...)` on the
 * Drizzle table contribution); `subject` / `object` name columns on
 * that table. The runtime compiles each projection into a Drizzle
 * query at activate time.
 */
export interface EdgeProjectionDef {
  readonly predicate: string;
  readonly from: string;
  readonly subject: string;
  readonly object: string;
  /** Optional temporal-validity columns. */
  readonly validityStart?: string;
  readonly validityEnd?: string;
}

/**
 * Policy expression — H.1 ships two leaf forms. Future tranches add
 * `any` / `all` / `not` / `equals` without changing existing call
 * sites; expressions are tree-shaped data.
 *
 * Reference paths:
 *   `$persona.<field>` — read from the acting principal
 *   `$target.<field>` — read from the action's resolved target bag
 *
 * The boot validator rejects expressions that reference unknown
 * predicate ids or unknown `$target.<field>` paths (cross-checked
 * against the action's declared `targetShape`).
 */
export type PolicyExpression =
  | { readonly role: string }
  | {
      readonly edge: {
        readonly predicate: string;
        readonly subject: string;
        readonly object: string;
      };
    }
  /**
   * H.2 combinators. `any` passes when at least one child expression
   * passes; `all` passes only when every child passes. Children can
   * themselves be combinators, so policies can express boolean trees
   * of arbitrary depth — e.g. `(CASE_MANAGES OR ORGANIZES) AND
   * (NOT auditor)` once `not` lands.
   *
   * Empty `any` is FALSE (degenerate OR over no clauses); empty `all`
   * is TRUE (degenerate AND over no clauses). Both forms are rejected
   * at boot by the graph validator since an empty combinator is
   * almost always an author bug.
   */
  | { readonly any: ReadonlyArray<PolicyExpression> }
  | { readonly all: ReadonlyArray<PolicyExpression> };

/**
 * A policy — a named access requirement attached to a qualified
 * action name. `id` matches `${pluginId}.${action.name}` so the boot
 * validator can prove coverage of every registered server action.
 *
 * `floor: true` marks a policy as not-overridable by config (Tranche
 * H.5). H.1 captures the flag but doesn't yet act on it.
 */
export interface PolicyDef {
  readonly id: string;
  readonly floor?: boolean;
  readonly requires: PolicyExpression;
}

/**
 * The `contributes.accessControl` shape on a plugin / module
 * manifest. All fields are optional — a plugin that ships only
 * vocabulary (no actions) might contribute only predicates +
 * projections, and a plugin that ships actions but no new vocabulary
 * contributes only policies.
 */
export interface AccessControlContributions {
  readonly personaKinds?: ReadonlyArray<PersonaKindDef>;
  readonly nodeKinds?: ReadonlyArray<NodeKindDef>;
  readonly predicates?: ReadonlyArray<PredicateDef>;
  readonly edgeProjections?: ReadonlyArray<EdgeProjectionDef>;
  readonly policies?: ReadonlyArray<PolicyDef>;
}

// ----------------------------------------------------------------------
// Server-action policy reference — what a `defineServerAction` carries
// ----------------------------------------------------------------------

/**
 * Reference attached to a server action. Either:
 *   - A string matching a contributed `PolicyDef.id` — the registry
 *     looks the policy up and evaluates at call time.
 *   - An explicit `{ kind: "open", reason }` — the action declares
 *     itself unprotected and audits the choice. Forces the author
 *     to confront the absence of a policy rather than allow silent
 *     omission.
 */
export type PolicyRef =
  | string
  | { readonly kind: "open"; readonly reason: string };

/**
 * Static shape of the target bag the action's policy can reference
 * via `$target.<field>`. The boot validator cross-checks every
 * expression's `$target.X` against this map. Use the optional
 * `normalize(input, ctx)` on the action to resolve parent ids
 * (e.g. `pwnId → meetingId`) before policy evaluation.
 *
 * Scalar types only — H.1 doesn't need nested shapes.
 */
export type TargetShape = Readonly<Record<string, "string" | "number" | "boolean">>;

// ----------------------------------------------------------------------
// Runtime API — `accessControlApiRef`
// ----------------------------------------------------------------------

/**
 * The acting principal — `IdentityApi.getActivePersona()` returns a
 * Persona whose `id` + `kind` map onto this shape. Kept narrow on
 * purpose; the access-control evaluator reads only what it needs.
 */
export interface AccessPrincipal {
  readonly personId: string;
  readonly kind: string;
}

/**
 * A single edge in the runtime rights graph. Stored edges and
 * projected edges share this shape — callers don't see which is
 * which.
 */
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

/**
 * The runtime access-control surface. Backed by the framework's
 * `AccessControlApiImpl` in `@plugin/runtime`. Plugins acquire it
 * via the canonical ref using the standard four accessors.
 */
export interface AccessControlApi {
  /**
   * Decide whether the principal may perform the action against the
   * normalized target. The qualified action name is the policy
   * lookup key; targets follow the action's declared `targetShape`.
   *
   * Actions declared `{ kind: "open", reason }` always allow; the
   * reason is captured in the success audit row.
   */
  canPerform(
    action: string,
    target: Readonly<Record<string, unknown>>,
    principal: AccessPrincipal,
  ): Promise<CanResult>;
  /** Active edges sourced from stored rows + compiled projections. */
  loadActiveEdges(): Promise<readonly AccessEdge[]>;
}

export const accessControlApiRef = createApiRef<AccessControlApi>({
  id: "core.accessControl",
});

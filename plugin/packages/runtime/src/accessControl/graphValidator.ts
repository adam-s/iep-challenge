/**
 * Access-model graph validator (Tranche H.1, D-0051).
 *
 * Walks the merged access-control vocabulary + every registered
 * server-action + every registered table; rejects boot when:
 *   - a policy references a predicate that wasn't declared;
 *   - a policy references an action that wasn't registered;
 *   - a registered action has no policy declared (or open) at all;
 *   - a predicate references node-kinds that weren't declared;
 *   - two plugins declare the same predicate id with different
 *     subject/object kinds (structural identity conflict);
 *   - an edge projection references a missing table, missing
 *     columns, or an undeclared predicate;
 *   - a policy expression references `$target.<X>` where `X` isn't
 *     part of the action's declared `targetShape`.
 *
 * Returns the violation list; createHost surfaces it via
 * HostValidationError alongside the existing manifest-level checks.
 *
 * The validator is `O(plugins + actions + tables + policies)`. No
 * DB access, no fingerprint cost — pure walk over manifest data.
 */
import { getTableColumns, getTableName, type Table } from "drizzle-orm";
import {
  type AnyServerAction,
  type Plugin,
  type PolicyDef,
  type PolicyExpression,
  type PredicateDef,
  type TargetShape,
} from "@plugin/core";
import type { AccessControlRegistry } from "./registry.js";

export interface GraphValidationContext {
  /** Frozen access model. */
  readonly registry: AccessControlRegistry;
  /** Every plugin (top-level + module) the host has accepted. */
  readonly plugins: readonly Plugin[];
}

/**
 * Returns the (possibly empty) list of violations. Caller appends to
 * its overall violation list and throws once at the end of createHost.
 */
export function validateAccessControlGraph(
  ctx: GraphValidationContext,
): readonly string[] {
  const violations: string[] = [];
  const { registry, plugins } = ctx;

  // Index server actions by qualified name + carry their declaring
  // plugin id for downstream namespace checks.
  const actionsByQualifiedName = new Map<string, AnyServerAction>();
  const actionOwnerByQualified = new Map<string, string>();
  for (const plugin of plugins) {
    for (const action of Object.values(plugin.contributes.serverActions ?? {})) {
      const qualified = `${plugin.id}.${action.name}`;
      actionsByQualifiedName.set(qualified, action);
      actionOwnerByQualified.set(qualified, plugin.id);
    }
  }

  // ── Registry-level duplicates (H1) ──────────────────────────────
  // First-contributor-wins is order-dependent enforcement; halt boot
  // until overlay semantics are designed.
  for (const dup of registry.duplicates()) {
    violations.push(
      `${dup.kind} "${dup.id}" is contributed by "${dup.firstOwner}" ` +
        `and again by "${dup.secondOwner}" — duplicate ${dup.kind} ids ` +
        `across plugins make boot order-dependent; rename or consolidate`,
    );
  }

  // Re-walk plugin contributions to detect predicate-shape conflicts
  // across plugins (the registry kept the first contributor).
  const predicatesByPlugin = new Map<string, { plugin: string; def: PredicateDef }[]>();
  for (const plugin of plugins) {
    const ac = plugin.contributes.accessControl;
    if (ac === undefined) continue;
    for (const pred of ac.predicates ?? []) {
      const bucket = predicatesByPlugin.get(pred.id);
      const entry = { plugin: plugin.id, def: pred };
      if (bucket === undefined) {
        predicatesByPlugin.set(pred.id, [entry]);
      } else {
        bucket.push(entry);
      }
    }
  }
  for (const [predicateId, entries] of predicatesByPlugin) {
    if (entries.length === 1) continue;
    const first = entries[0]!.def;
    for (let i = 1; i < entries.length; i++) {
      const next = entries[i]!.def;
      if (
        next.subjectKind !== first.subjectKind ||
        next.objectKind !== first.objectKind
      ) {
        violations.push(
          `predicate "${predicateId}" declared by "${entries[0]!.plugin}" ` +
            `with { subject: ${first.subjectKind}, object: ${first.objectKind} } ` +
            `but redeclared by "${entries[i]!.plugin}" with ` +
            `{ subject: ${next.subjectKind}, object: ${next.objectKind} } — ` +
            `predicate ids are structural identity, redeclaring with different kinds is a conflict`,
        );
      }
    }
  }

  // Predicate kinds reference declared node kinds.
  for (const pred of registry.predicates()) {
    if (!registry.hasNodeKind(pred.subjectKind)) {
      violations.push(
        `predicate "${pred.id}" (contributed by "${registry.contributorOfPredicate(pred.id)}") ` +
          `references undeclared node kind "${pred.subjectKind}" — add it to ` +
          `contributes.accessControl.nodeKinds in some installed plugin`,
      );
    }
    if (!registry.hasNodeKind(pred.objectKind)) {
      violations.push(
        `predicate "${pred.id}" (contributed by "${registry.contributorOfPredicate(pred.id)}") ` +
          `references undeclared node kind "${pred.objectKind}" — add it to ` +
          `contributes.accessControl.nodeKinds in some installed plugin`,
      );
    }
  }

  // ── Every action has a policy declaration (open or named) ───────
  // Named policies MUST equal the qualified action name (P1 #1 from
  // the external review): the declared `policy: "X"` string is the
  // ground truth, NOT just a typed handle the validator ignores.
  // Eliminates cross-plugin policy theft + typo'd lookups in one
  // constraint.
  for (const [qualified, action] of actionsByQualifiedName) {
    const policy = action.policy;
    if (typeof policy === "object" && policy.kind === "open") {
      // H4: reason must be non-empty so authors articulate WHY the
      // action is intentionally unprotected.
      if (typeof policy.reason !== "string" || policy.reason.trim() === "") {
        violations.push(
          `server action "${qualified}" declares { kind: "open" } without ` +
            `a non-empty reason — open-policy actions must articulate WHY ` +
            `they're intentionally unprotected (the reason lands in audit)`,
        );
      }
      continue;
    }
    if (typeof policy !== "string") {
      violations.push(
        `server action "${qualified}" has malformed policy declaration ` +
          `${JSON.stringify(policy)} — must be a string id matching the ` +
          `qualified action name or { kind: "open", reason: "..." }`,
      );
      continue;
    }
    // Enforce policy id === qualified name. The runtime canPerform
    // call uses entry.qualifiedName as the lookup key; any deviation
    // here would silently authorize via the wrong policy.
    if (policy !== qualified) {
      violations.push(
        `server action "${qualified}" declares policy "${policy}" — the ` +
          `policy id must equal the qualified action name (one policy per ` +
          `action; cross-plugin policy attachment is not supported)`,
      );
      continue;
    }
    const found = registry.policy(qualified);
    if (found === undefined) {
      violations.push(
        `server action "${qualified}" declares policy "${policy}" but no ` +
          `installed plugin contributes a policy with that id ` +
          `(under contributes.accessControl.policies)`,
      );
    }
  }

  // Every policy references existing predicates + a matching action +
  // valid `$target.X` paths + lives in the right namespace.
  for (const policy of registry.policies()) {
    const action = actionsByQualifiedName.get(policy.id);
    if (action === undefined) {
      violations.push(
        `policy "${policy.id}" (contributed by "${registry.contributorOfPolicy(policy.id)}") ` +
          `does not correspond to any registered server action; ` +
          `policy ids must match \`\${pluginId}.\${actionName}\``,
      );
    }
    // Policy id must start with `${contributorPluginId}.` — a plugin
    // cannot contribute a policy in another plugin's namespace.
    const contributor = registry.contributorOfPolicy(policy.id);
    const actionOwner = actionOwnerByQualified.get(policy.id);
    if (
      contributor !== undefined &&
      actionOwner !== undefined &&
      contributor !== actionOwner
    ) {
      violations.push(
        `policy "${policy.id}" contributed by "${contributor}" attaches to ` +
          `action owned by "${actionOwner}" — policies must be contributed ` +
          `by the plugin that owns the action`,
      );
    }
    const shape = action?.targetShape;
    validateExpression(policy, policy.requires, shape, registry, violations);
  }

  // Every projection references a declared predicate + a registered
  // table + columns that exist on that table.
  //
  // Iter 31 perf fix: previously called validateProjection(proj, plugins, ...)
  // which scanned every plugin's tables for each projection — O(P × T_avg)
  // per projection, O(projections × total_tables) overall. With 100 plugins ×
  // 50 tables × 50 projections that's 250k inner-loop iterations PLUS one
  // getTableName() call each (Drizzle's symbol lookup is non-trivial). Build
  // the table-by-SQL-name lookup ONCE up front so projection validation is
  // O(projections + total_tables) instead of the product.
  const tablesByName = collectTablesBySqlName(plugins);
  for (const proj of registry.projections()) {
    validateProjection(proj, tablesByName, registry, violations);
  }

  return violations;
}

/**
 * Build a {sqlName → Drizzle table} map across every plugin's table
 * contributions. Done once per boot; consumed by every projection
 * validation. Skips non-Drizzle values silently — createHost's
 * table-validation pass (run before access-control validation)
 * catches non-tables, so we don't double-report here.
 */
function collectTablesBySqlName(
  plugins: readonly Plugin[],
): ReadonlyMap<string, Table> {
  const out = new Map<string, Table>();
  for (const plugin of plugins) {
    for (const value of Object.values(plugin.contributes.tables ?? {})) {
      try {
        const t = value as Table;
        out.set(getTableName(t), t);
      } catch {
        // Not a Drizzle table; skip.
      }
    }
  }
  return out;
}

function validateExpression(
  policy: PolicyDef,
  expr: PolicyExpression,
  targetShape: TargetShape | undefined,
  registry: AccessControlRegistry,
  violations: string[],
): void {
  // C3: an expression must carry EXACTLY ONE form-key. A manifest
  // that ships `{ role: "x", edge: { ... } }` would pass TS (the
  // union widens) but only the first match would evaluate — the
  // other half is dead carryover. Reject at boot.
  if (typeof expr !== "object" || expr === null) {
    violations.push(
      `policy "${policy.id}" has malformed requires: must be an object`,
    );
    return;
  }
  // hasOwnProperty (NOT `key in expr`): inherited keys from
  // Object.prototype would otherwise count as "form keys" and
  // either pass through or trigger a phantom "multiple form
  // keys" violation.
  const formKeys = ["role", "edge", "any", "all"].filter((k) =>
    Object.prototype.hasOwnProperty.call(expr, k),
  );
  if (formKeys.length === 0) {
    violations.push(
      `policy "${policy.id}" requires expression has no recognized form key ` +
        `(expected one of: role, edge, any, all)`,
    );
    return;
  }
  if (formKeys.length > 1) {
    violations.push(
      `policy "${policy.id}" requires expression carries multiple form keys ` +
        `(${formKeys.join(", ")}) — exactly one of: role, edge, any, all`,
    );
    return;
  }
  if (Object.prototype.hasOwnProperty.call(expr, "role")) {
    // Role ids are open strings the contribution graph validates via
    // the persona-kinds inventory. H.3 wires this; for H.1 we leave
    // role values unconstrained (any string passes) so the first
    // working slice doesn't depend on the persona-kinds tranche.
    return;
  }
  // H.2 combinators — recurse into each child expression. An empty
  // children array is almost certainly an author bug; reject so the
  // mistake surfaces at boot instead of evaluating to OR-of-nothing
  // (always false) or AND-of-nothing (always true).
  if (Object.prototype.hasOwnProperty.call(expr, "any")) {
    const children = (expr as { any: unknown }).any;
    if (!Array.isArray(children)) {
      violations.push(
        `policy "${policy.id}" requires.any must be an array of expressions`,
      );
      return;
    }
    if (children.length === 0) {
      violations.push(
        `policy "${policy.id}" requires.any must have at least one child`,
      );
      return;
    }
    for (const child of children) {
      validateExpression(
        policy,
        child as PolicyExpression,
        targetShape,
        registry,
        violations,
      );
    }
    return;
  }
  if (Object.prototype.hasOwnProperty.call(expr, "all")) {
    const children = (expr as { all: unknown }).all;
    if (!Array.isArray(children)) {
      violations.push(
        `policy "${policy.id}" requires.all must be an array of expressions`,
      );
      return;
    }
    if (children.length === 0) {
      violations.push(
        `policy "${policy.id}" requires.all must have at least one child`,
      );
      return;
    }
    for (const child of children) {
      validateExpression(
        policy,
        child as PolicyExpression,
        targetShape,
        registry,
        violations,
      );
    }
    return;
  }
  if (Object.prototype.hasOwnProperty.call(expr, "edge")) {
    const edgeExpr = (expr as { edge: unknown }).edge;
    if (edgeExpr === null || typeof edgeExpr !== "object") {
      violations.push(
        `policy "${policy.id}" requires.edge must be an object — got ` +
          `${edgeExpr === null ? "null" : typeof edgeExpr}`,
      );
      return;
    }
    const edge = edgeExpr as {
      predicate?: unknown;
      subject?: unknown;
      object?: unknown;
    };
    if (
      typeof edge.predicate !== "string" ||
      typeof edge.subject !== "string" ||
      typeof edge.object !== "string"
    ) {
      violations.push(
        `policy "${policy.id}" requires.edge must have string ` +
          `predicate/subject/object fields`,
      );
      return;
    }
    if (registry.predicate(edge.predicate) === undefined) {
      violations.push(
        `policy "${policy.id}" references undeclared predicate ` +
          `"${edge.predicate}"`,
      );
    }
    validateRef(policy, edge.subject, "subject", targetShape, violations);
    validateRef(policy, edge.object, "object", targetShape, violations);
    return;
  }
}

function validateRef(
  policy: PolicyDef,
  ref: string,
  role: "subject" | "object",
  targetShape: TargetShape | undefined,
  violations: string[],
): void {
  if (ref.startsWith("$persona.")) {
    const field = ref.slice("$persona.".length);
    if (field !== "personId" && field !== "kind") {
      violations.push(
        `policy "${policy.id}" ${role} reference "${ref}" — ` +
          `valid $persona fields are "personId" and "kind"`,
      );
    }
    return;
  }
  if (ref.startsWith("$target.")) {
    const field = ref.slice("$target.".length);
    // hasOwnProperty.call (not `field in targetShape` nor
    // `targetShape[field] === undefined`): `__proto__`,
    // `constructor`, `toString`, etc. are inherited from
    // Object.prototype on a plain object literal — `field in
    // shape` returns true and `shape[field] === undefined` is
    // false. Without this check, `$target.__proto__` references
    // slip through the validator, leaving only the evaluator's
    // typeof-string filter to stop them.
    if (
      targetShape === undefined ||
      !Object.prototype.hasOwnProperty.call(targetShape, field)
    ) {
      violations.push(
        `policy "${policy.id}" ${role} reference "${ref}" — ` +
          `field "${field}" is not declared on the action's targetShape`,
      );
    }
    return;
  }
  // Literal — no validation needed.
}

function validateProjection(
  proj: {
    readonly predicate: string;
    readonly tableSqlName: string;
    readonly subjectColumn: string;
    readonly objectColumn: string;
    readonly validityStartColumn?: string;
    readonly validityEndColumn?: string;
    readonly contributedBy: string;
  },
  tablesByName: ReadonlyMap<string, Table>,
  registry: AccessControlRegistry,
  violations: string[],
): void {
  if (registry.predicate(proj.predicate) === undefined) {
    violations.push(
      `edge projection contributed by "${proj.contributedBy}" references ` +
        `undeclared predicate "${proj.predicate}"`,
    );
    return;
  }
  // Locate the table by SQL name. The TableRegistry doesn't exist
  // yet at validation time (createHost runs validation before
  // activate); the caller built a tablesByName map from plugin
  // contributions directly (collectTablesBySqlName) so projection
  // lookup is O(1) instead of a per-projection plugin scan.
  const table = tablesByName.get(proj.tableSqlName);
  if (table === undefined) {
    violations.push(
      `edge projection ${proj.predicate} (contributed by "${proj.contributedBy}") ` +
        `references table "${proj.tableSqlName}" — no installed plugin contributes a table with that SQL name`,
    );
    return;
  }
  const columns = getTableColumns(table);
  // Use hasOwnProperty (NOT `columns[name] === undefined`):
  // `columns["__proto__"]`, `columns["constructor"]`,
  // `columns["toString"]` etc. resolve via Object.prototype
  // inheritance and would silently pass an `=== undefined`
  // check. Same defense as the $target.X path check above.
  const hasColumn = (name: string): boolean =>
    Object.prototype.hasOwnProperty.call(columns, name);
  for (const [role, name] of [
    ["subject", proj.subjectColumn] as const,
    ["object", proj.objectColumn] as const,
  ]) {
    if (!hasColumn(name)) {
      violations.push(
        `edge projection ${proj.predicate} (contributed by "${proj.contributedBy}") ` +
          `references ${role} column "${name}" on table "${proj.tableSqlName}", but that column does not exist`,
      );
    }
  }
  for (const [role, name] of [
    ["validityStart", proj.validityStartColumn] as const,
    ["validityEnd", proj.validityEndColumn] as const,
  ]) {
    if (name !== undefined && !hasColumn(name)) {
      violations.push(
        `edge projection ${proj.predicate} (contributed by "${proj.contributedBy}") ` +
          `references ${role} column "${name}" on table "${proj.tableSqlName}", but that column does not exist`,
      );
    }
  }
}


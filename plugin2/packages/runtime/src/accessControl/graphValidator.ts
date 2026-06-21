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
   
  readonly registry: AccessControlRegistry;
   
  readonly plugins: readonly Plugin[];
}

export function validateAccessControlGraph(
  ctx: GraphValidationContext,
): readonly string[] {
  const violations: string[] = [];
  const { registry, plugins } = ctx;

  
  const actionsByQualifiedName = new Map<string, AnyServerAction>();
  const actionOwnerByQualified = new Map<string, string>();
  for (const plugin of plugins) {
    for (const action of Object.values(plugin.contributes.serverActions ?? {})) {
      const qualified = `${plugin.id}.${action.name}`;
      actionsByQualifiedName.set(qualified, action);
      actionOwnerByQualified.set(qualified, plugin.id);
    }
  }

  
  
  for (const dup of registry.duplicates()) {
    violations.push(
      `${dup.kind} "${dup.id}" is contributed by "${dup.firstOwner}" ` +
        `and again by "${dup.secondOwner}" — duplicate ${dup.kind} ids ` +
        `across plugins make boot order-dependent; rename or consolidate`,
    );
  }

  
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

  

  
  
  for (const [qualified, action] of actionsByQualifiedName) {
    const policy = action.policy;
    if (typeof policy === "object" && policy.kind === "open") {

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

  
  for (const policy of registry.policies()) {
    const action = actionsByQualifiedName.get(policy.id);

    
    
    const policyScope = policy.scope ?? "action";
    if (policyScope === "action" && action === undefined) {
      violations.push(
        `policy "${policy.id}" (contributed by "${registry.contributorOfPolicy(policy.id)}") ` +
          `does not correspond to any registered server action; ` +
          `policy ids must match \`\${pluginId}.\${actionName}\` ` +
          `(or set scope: "read" to declare a standalone read policy)`,
      );
    }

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

    
    const shape = policyScope === "read" ? undefined : action?.targetShape;
    validateExpression(policy, policy.requires, shape, registry, violations);
  }

  

  

  

  const tablesByName = collectTablesBySqlName(plugins);
  for (const proj of registry.projections()) {
    validateProjection(proj, tablesByName, registry, violations);
  }

  return violations;
}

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

  
  
  if (typeof expr !== "object" || expr === null) {
    violations.push(
      `policy "${policy.id}" has malformed requires: must be an object`,
    );
    return;
  }

  
  
  const formKeys = ["role", "edge", "any", "all", "not", "equals"].filter((k) =>
    Object.prototype.hasOwnProperty.call(expr, k),
  );
  if (formKeys.length === 0) {
    violations.push(
      `policy "${policy.id}" requires expression has no recognized form key ` +
        `(expected one of: role, edge, any, all, not, equals)`,
    );
    return;
  }
  if (formKeys.length > 1) {
    violations.push(
      `policy "${policy.id}" requires expression carries multiple form keys ` +
        `(${formKeys.join(", ")}) — exactly one of: role, edge, any, all, not, equals`,
    );
    return;
  }
  if (Object.prototype.hasOwnProperty.call(expr, "role")) {
    // A { role: "X" } form must name a declared personaKind. An
    // undeclared role (typo, or a vocabulary that drifted — e.g.
    // "parent" when the kind is "family") matches no principal and
    // silently never grants, so a policy meant to allow someone
    // allows no one. Catch it at boot.
    const roleVal = (expr as { role: unknown }).role;
    if (typeof roleVal !== "string") {
      violations.push(
        `policy "${policy.id}" requires.role must be a string persona-kind id`,
      );
    } else if (!registry.hasPersonaKind(roleVal)) {
      violations.push(
        `policy "${policy.id}" references undeclared persona kind "${roleVal}" ` +
          `in a { role } form — declare it in some plugin's ` +
          `contributes.accessControl.personaKinds, or fix the typo ` +
          `(a role matching no declared kind silently never grants)`,
      );
    }
    return;
  }

  
  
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
  if (Object.prototype.hasOwnProperty.call(expr, "not")) {
    const child = (expr as { not: unknown }).not;
    if (child === null || typeof child !== "object") {
      violations.push(
        `policy "${policy.id}" requires.not must be an expression object`,
      );
      return;
    }
    validateExpression(
      policy,
      child as PolicyExpression,
      targetShape,
      registry,
      violations,
    );
    return;
  }
  if (Object.prototype.hasOwnProperty.call(expr, "equals")) {
    const eq = (expr as { equals: unknown }).equals;
    if (eq === null || typeof eq !== "object") {
      violations.push(
        `policy "${policy.id}" requires.equals must be { left, right } object`,
      );
      return;
    }
    const e = eq as { left?: unknown; right?: unknown };
    if (typeof e.left !== "string" || typeof e.right !== "string") {
      violations.push(
        `policy "${policy.id}" requires.equals.left and .right must both be strings`,
      );
      return;
    }
    validateRef(policy, e.left, "subject", targetShape, violations);
    validateRef(policy, e.right, "object", targetShape, violations);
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

    if (field !== "personId" && field !== "kind" && field !== "id") {
      violations.push(
        `policy "${policy.id}" ${role} reference "${ref}" — ` +
          `valid $persona fields are "personId" (or "id" alias) and "kind"`,
      );
    }
    return;
  }
  if (ref.startsWith("$target.")) {
    const field = ref.slice("$target.".length);

    

    

    

    

    if (targetShape === undefined) return;
    if (!Object.prototype.hasOwnProperty.call(targetShape, field)) {
      violations.push(
        `policy "${policy.id}" ${role} reference "${ref}" — ` +
          `field "${field}" is not declared on the action's targetShape`,
      );
    }
    return;
  }
  
}

function validateProjection(
  proj: {
    readonly predicate: string | null;
    readonly predicateColumn: string | null;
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

  

  const label = proj.predicate ?? `column:${proj.predicateColumn ?? "?"}`;
  if (proj.predicate !== null) {
    if (registry.predicate(proj.predicate) === undefined) {
      violations.push(
        `edge projection contributed by "${proj.contributedBy}" references ` +
          `undeclared predicate "${proj.predicate}"`,
      );
      return;
    }
  }

  

  const table = tablesByName.get(proj.tableSqlName);
  if (table === undefined) {
    violations.push(
      `edge projection ${label} (contributed by "${proj.contributedBy}") ` +
        `references table "${proj.tableSqlName}" — no installed plugin contributes a table with that SQL name`,
    );
    return;
  }
  const columns = getTableColumns(table);

  

  const hasColumn = (name: string): boolean =>
    Object.prototype.hasOwnProperty.call(columns, name);
  for (const [role, name] of [
    ["subject", proj.subjectColumn] as const,
    ["object", proj.objectColumn] as const,
  ]) {
    if (!hasColumn(name)) {
      violations.push(
        `edge projection ${label} (contributed by "${proj.contributedBy}") ` +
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
        `edge projection ${label} (contributed by "${proj.contributedBy}") ` +
          `references ${role} column "${name}" on table "${proj.tableSqlName}", but that column does not exist`,
      );
    }
  }
  
  if (proj.predicateColumn !== null && !hasColumn(proj.predicateColumn)) {
    violations.push(
      `edge projection ${label} (contributed by "${proj.contributedBy}") ` +
        `references predicate column "${proj.predicateColumn}" on table "${proj.tableSqlName}", but that column does not exist`,
    );
  }
}


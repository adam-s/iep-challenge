/**
 * createHost — the two-phase plugin lifecycle.
 *
 * Per design doc §7:
 *   Phase 1 (this iteration): validate every plugin's manifest as
 *     pure data. Catch conflicts BEFORE any plugin code runs. If
 *     validation fails, no activate() has been called, no partial
 *     state exists, the error message points at the manifest issue.
 *   Phase 2 (iteration 2.3): activate plugins in topological order
 *     on `consumes`. Inject the PluginContext. Build registries.
 *
 * Phase 1 (this file) checks:
 *   - plugin id uniqueness
 *   - apiRef id uniqueness (no two plugins claim the same ApiRef)
 *   - extensionPoint id uniqueness (no two plugins own the same point)
 *   - `consumes` ApiRefs all resolve to a plugin's contributed apiRefs
 *   - `contributesTo` extension points all resolve to a plugin's
 *     contributed extensionPoints
 *   - auditEmitter channel uniqueness
 *
 * Deferred to later phases (because the contribution shapes aren't
 * yet typed): route conflicts, table conflicts, server-action name
 * conflicts. These all land in Phase 5+ when the contribution shapes
 * get real types.
 */
import type { ApiRef, ExtensionPoint, Plugin } from "@plugin/core";
import { isStateMachineSpec, tableSqlName } from "@plugin/core";
import { AccessControlRegistry } from "./accessControl/registry.js";
import { validateAccessControlGraph } from "./accessControl/graphValidator.js";
import type { Source } from "./source.js";

/**
 * Configuration passed to createHost. `plugins` is the explicit list
 * — no auto-discovery (design doc Section 6 + DECISIONS during plugin
 * evaluation). `source` reads/writes the layered config.
 */
export interface HostConfig {
  readonly plugins: readonly Plugin[];
  readonly source: Source;
}

/**
 * The validated-but-not-yet-activated host. Returned from createHost()
 * Phase 1. Holds the plugins, source, and the resolved cross-plugin
 * graph (consume → provider, contributesTo → owner). Iteration 2.3
 * adds `.activate()` to produce the live HostInstance.
 */
export interface ValidatedHost {
  readonly plugins: readonly Plugin[];
  readonly source: Source;
  /** For every plugin, the plugins it consumes from (resolved). */
  readonly consumerGraph: ReadonlyMap<string, readonly string[]>;
  /** For every plugin, the plugins it contributes to (resolved). */
  readonly contributorGraph: ReadonlyMap<string, readonly string[]>;
  /** apiRef id → plugin id (the implementer). */
  readonly apiRefOwners: ReadonlyMap<string, string>;
  /** extensionPoint id → plugin id (the owner). */
  readonly extensionPointOwners: ReadonlyMap<string, string>;
  /**
   * The frozen access-control model assembled from every plugin's
   * `contributes.accessControl`. Validated as a graph in createHost
   * BEFORE any plugin's activate() runs (Tranche H.1, D-0048).
   */
  readonly accessControlRegistry: AccessControlRegistry;
}

/**
 * Error thrown when Phase 1 validation fails. Carries a `violations`
 * array so the host can surface every problem at once instead of one
 * at a time.
 */
export class HostValidationError extends Error {
  readonly violations: readonly string[];
  constructor(violations: readonly string[]) {
    super(
      violations.length === 1
        ? `Host validation failed: ${violations[0]}`
        : `Host validation failed (${violations.length} violations):\n` +
            violations.map((v) => `  - ${v}`).join("\n"),
    );
    this.name = "HostValidationError";
    this.violations = violations;
  }
}

/**
 * Construct and validate a host. Throws HostValidationError if any
 * manifest conflicts. No plugin code runs in this function — only
 * .contributes data is read.
 */
export function createHost(config: HostConfig): ValidatedHost {
  const violations: string[] = [];

  // Track everything-owned-by-whom for cross-reference checks.
  const pluginsById = new Map<string, Plugin>();
  const apiRefOwners = new Map<string, string>();
  const extensionPointOwners = new Map<string, string>();
  const auditEmittersOwners = new Map<string, string>();
  const serverActionOwners = new Map<string, string>();
  const stateMachineOwners = new Map<string, string>();
  const tableOwners = new Map<string, string>();
  const realtimeTopicOwners = new Map<string, string>();

  // ── First pass: collect identities + catch conflicts ──────────────
  for (const plugin of config.plugins) {
    // Null/undefined/non-object guard — the !__plugin check below
    // would crash with TypeError on null. Surface as a violation
    // alongside other manifest errors.
    if (plugin === null || plugin === undefined || typeof plugin !== "object") {
      violations.push(
        `value passed in plugins[] is not a Plugin (got ${plugin === null ? "null" : typeof plugin}) — did you forget definePlugin()?`,
      );
      continue;
    }
    if (!plugin.__plugin) {
      violations.push(
        `value passed in plugins[] is not a Plugin — did you forget definePlugin()? Got: ${JSON.stringify(plugin)}`,
      );
      continue;
    }
    // Even when __plugin is true (handcrafted brand bypass),
    // sanity-check the structural fields definePlugin guarantees:
    // id + version are non-empty strings; contributes is an
    // object. Without these checks, a half-built plugin would
    // pass deep into the validators and emit confusing errors
    // like "duplicate plugin id ''" or crash on missing fields.
    if (typeof plugin.id !== "string" || plugin.id.length === 0) {
      violations.push(
        `plugin with __plugin brand has missing or non-string id — definePlugin() rejects this, so this object was constructed by hand`,
      );
      continue;
    }
    // Re-apply the dot-forbid grammar (iter 33) defensively for
    // handcrafted __plugin brands. definePlugin enforces this, but
    // brand-spoofed objects bypass that path. Without re-applying
    // here, a handcrafted plugin with id "a.b" would pass into the
    // graph and ServerActionRegistry's per-call prefix-ownership
    // checks would collide for any plugin id that's a prefix of
    // another (e.g., handcrafted "a.b" vs real "a").
    if (plugin.id.includes(".")) {
      violations.push(
        `plugin "${plugin.id}" id contains "." — plugin ids may not contain ` +
          `"." (reserved as the qualified-name separator). This handcrafted ` +
          `__plugin brand bypassed definePlugin's id-grammar check.`,
      );
      continue;
    }
    if (typeof plugin.version !== "string" || plugin.version.length === 0) {
      violations.push(
        `plugin "${plugin.id}" has missing or non-string version — definePlugin() rejects this, so this object was constructed by hand`,
      );
      continue;
    }
    if (
      plugin.contributes === undefined ||
      plugin.contributes === null ||
      typeof plugin.contributes !== "object"
    ) {
      violations.push(
        `plugin "${plugin.id}" has missing or malformed contributes — must be an object (use {} for an empty plugin)`,
      );
      continue;
    }

    // id uniqueness
    if (pluginsById.has(plugin.id)) {
      violations.push(
        `duplicate plugin id "${plugin.id}" — two plugins cannot share an id`,
      );
      continue;
    }
    pluginsById.set(plugin.id, plugin);

    // apiRef uniqueness
    for (const ref of plugin.contributes.apiRefs ?? []) {
      const existingOwner = apiRefOwners.get(ref.id);
      if (existingOwner !== undefined) {
        violations.push(
          `ApiRef "${ref.id}" is contributed by both "${existingOwner}" and "${plugin.id}" — only one plugin may own a given ApiRef`,
        );
        continue;
      }
      apiRefOwners.set(ref.id, plugin.id);
    }

    // extensionPoint uniqueness
    for (const point of plugin.contributes.extensionPoints ?? []) {
      const existingOwner = extensionPointOwners.get(point.id);
      if (existingOwner !== undefined) {
        violations.push(
          `ExtensionPoint "${point.id}" is contributed by both "${existingOwner}" and "${plugin.id}" — only one plugin may own a given point`,
        );
        continue;
      }
      extensionPointOwners.set(point.id, plugin.id);
    }

    // server action uniqueness (qualified `${pluginId}.${name}` is
    // unique by construction within one plugin; cross-plugin collisions
    // are checked here for early-failure rather than at runtime).
    for (const action of Object.values(plugin.contributes.serverActions ?? {})) {
      const qualified = `${plugin.id}.${action.name}`;
      const existingOwner = serverActionOwners.get(qualified);
      if (existingOwner !== undefined) {
        violations.push(
          `server action "${qualified}" is contributed by both "${existingOwner}" and "${plugin.id}" — only one plugin may own a given qualified action name`,
        );
        continue;
      }
      serverActionOwners.set(qualified, plugin.id);
    }

    // state machine uniqueness — qualified `${pluginId}.${name}` must
    // be globally unique. Local name comes from the spec wrapper (if
    // present) or the contribution map key.
    for (const [mapKey, contribution] of Object.entries(
      plugin.contributes.stateMachines ?? {},
    )) {
      const localName = isStateMachineSpec(contribution)
        ? contribution.name
        : mapKey;
      const qualified = `${plugin.id}.${localName}`;
      const existingOwner = stateMachineOwners.get(qualified);
      if (existingOwner !== undefined) {
        violations.push(
          `state machine "${qualified}" is contributed by both "${existingOwner}" and "${plugin.id}" — only one plugin may own a given qualified machine name`,
        );
        continue;
      }
      stateMachineOwners.set(qualified, plugin.id);
    }

    // table SQL-name uniqueness — Drizzle uses the SQL name directly
    // for migrations, so two plugins claiming the same SQL name would
    // silently overwrite each other's schema. Phase-1 validation
    // rejects the collision before any plugin code runs.
    for (const [mapKey, table] of Object.entries(
      plugin.contributes.tables ?? {},
    )) {
      let sqlName: string;
      try {
        sqlName = tableSqlName(table);
      } catch {
        violations.push(
          `plugin "${plugin.id}" contributes "${mapKey}" under tables{} but the value is not a Drizzle table (no getTableName) — wrap with pgTable(...) or equivalent`,
        );
        continue;
      }
      const existingOwner = tableOwners.get(sqlName);
      if (existingOwner !== undefined) {
        violations.push(
          `table SQL name "${sqlName}" is contributed by both "${existingOwner}" and "${plugin.id}" — table names must be globally unique across plugins`,
        );
        continue;
      }
      tableOwners.set(sqlName, plugin.id);
    }

    // realtime topic uniqueness
    for (const topic of plugin.contributes.realtime ?? []) {
      const qualified = `${plugin.id}.${topic.name}`;
      const existingOwner = realtimeTopicOwners.get(qualified);
      if (existingOwner !== undefined) {
        violations.push(
          `realtime topic "${qualified}" is contributed by both "${existingOwner}" and "${plugin.id}" — only one plugin may own a given qualified topic`,
        );
        continue;
      }
      realtimeTopicOwners.set(qualified, plugin.id);
    }

    // audit emitter uniqueness
    for (const channel of plugin.contributes.auditEmitters ?? []) {
      const existingOwner = auditEmittersOwners.get(channel);
      if (existingOwner !== undefined) {
        violations.push(
          `audit channel "${channel}" is contributed by both "${existingOwner}" and "${plugin.id}" — only one plugin may emit on a given channel`,
        );
        continue;
      }
      auditEmittersOwners.set(channel, plugin.id);
    }
  }

  // ── Module extends-target validation (P1 #2 from external review) ─
  // A `defineModule({ extends: hostPluginId })` value's contract is
  // that the host plugin EXISTS in the activation set. Previously
  // unchecked → a module with `extends: "missing"` could enter the
  // system, leave the host-plugin relationship unverified, and
  // contribute to extension points the would-be host didn't declare.
  for (const plugin of pluginsById.values()) {
    if (plugin.extends === undefined) continue;
    if (plugin.extends === plugin.id) {
      violations.push(
        `module "${plugin.id}" declares extends: "${plugin.extends}" — ` +
          `a module cannot extend itself`,
      );
      continue;
    }
    if (!pluginsById.has(plugin.extends)) {
      violations.push(
        `module "${plugin.id}" declares extends: "${plugin.extends}" but ` +
          `no installed plugin has that id — defineModule's host plugin ` +
          `must be present in the host's plugins[] list`,
      );
      continue;
    }
    // Backstage gap #1 — modules are dependents of one plugin. A
    // module's contributesTo MUST target extension points owned by
    // the extends-host (or the host plugin itself transitively
    // owning a point via another module — strict semantics for now:
    // owner must be extends-target). A module contributing to some
    // other plugin's extension point is a structural lie — it
    // claims to extend X but actually attaches to Y.
    const host = plugin.extends;
    for (const point of plugin.contributes.contributesTo ?? []) {
      const owner = extensionPointOwners.get(point.id);
      if (owner !== undefined && owner !== host) {
        violations.push(
          `module "${plugin.id}" declares extends: "${host}" but contributes ` +
            `to extension point "${point.id}" owned by "${owner}" — a ` +
            `module's contributesTo must target extension points owned by ` +
            `its declared extends-host. To attach to another plugin's point, ` +
            `use a top-level definePlugin instead of defineModule.`,
        );
      }
    }
  }

  // ── Second pass: cross-references resolve ─────────────────────────
  // Graph: which plugins each plugin consumes from / contributes to.
  // Used by Phase 2 (activation order) and by validation here.
  const consumerGraph = new Map<string, string[]>();
  const contributorGraph = new Map<string, string[]>();
  for (const plugin of pluginsById.values()) {
    consumerGraph.set(plugin.id, []);
    contributorGraph.set(plugin.id, []);
  }

  for (const plugin of pluginsById.values()) {
    // `consumes: [apiRefA, apiRefB]` — each must resolve to some plugin's apiRef.
    for (const ref of plugin.consumes ?? []) {
      const owner = apiRefOwners.get(ref.id);
      if (owner === undefined) {
        violations.push(
          `plugin "${plugin.id}" consumes ApiRef "${ref.id}" but no installed plugin contributes it — check spelling or plugins[] list`,
        );
        continue;
      }
      if (owner === plugin.id) {
        violations.push(
          `plugin "${plugin.id}" consumes its own ApiRef "${ref.id}" — that's a cycle of length 1; reorganize so the consumer is a separate plugin or drop the consumes declaration`,
        );
        continue;
      }
      consumerGraph.get(plugin.id)!.push(owner);
    }

    // `optionalConsumes: [apiRefA]` — provider plugin allowed to be
    // absent (external review #3 P2 #4). When present, the edge
    // contributes to activation ordering so the optional provider
    // activates before this plugin's activate() runs. When absent,
    // boot succeeds; ctx.api.getOptional returns undefined.
    //
    // Refs in BOTH consumes and optionalConsumes are an authoring
    // error — the contract is "either required and present, OR
    // optional and may be absent" — not both.
    const requiredIds = new Set((plugin.consumes ?? []).map((r) => r.id));
    for (const ref of plugin.optionalConsumes ?? []) {
      if (requiredIds.has(ref.id)) {
        violations.push(
          `plugin "${plugin.id}" lists ApiRef "${ref.id}" in BOTH consumes ` +
            `and optionalConsumes — pick one (required-and-present, or ` +
            `optional-may-be-absent; not both)`,
        );
        continue;
      }
      const owner = apiRefOwners.get(ref.id);
      if (owner === undefined) {
        continue; // genuinely optional — provider absent is fine
      }
      if (owner === plugin.id) {
        violations.push(
          `plugin "${plugin.id}" optionally consumes its own ApiRef "${ref.id}" — that's a cycle of length 1; drop the declaration`,
        );
        continue;
      }
      consumerGraph.get(plugin.id)!.push(owner);
    }

    // `contributesTo: [pointA, pointB]` — each must resolve to some plugin's extensionPoint.
    for (const point of plugin.contributes.contributesTo ?? []) {
      const owner = extensionPointOwners.get(point.id);
      if (owner === undefined) {
        violations.push(
          `plugin "${plugin.id}" contributes to extensionPoint "${point.id}" but no installed plugin declares it — check spelling or plugins[] list`,
        );
        continue;
      }
      if (owner === plugin.id) {
        violations.push(
          `plugin "${plugin.id}" contributes to its own extensionPoint "${point.id}" — the owner consumes its own point; explicit self-contribution is not allowed`,
        );
        continue;
      }
      contributorGraph.get(plugin.id)!.push(owner);
    }
  }

  // ── Third pass: access-control graph validation ────────────────────
  // Build the access-control registry from manifest contributions
  // then walk the merged graph. Halts boot on every category of
  // inconsistency named in D-0051. Runs AFTER the existing
  // manifest-level checks so violations from earlier passes surface
  // first (the access-control validator can rely on tables /
  // server actions being well-formed).
  const accessControlRegistry = AccessControlRegistry.fromPlugins(
    [...pluginsById.values()],
  );
  const acViolations = validateAccessControlGraph({
    registry: accessControlRegistry,
    plugins: [...pluginsById.values()],
  });
  for (const v of acViolations) violations.push(v);

  if (violations.length > 0) {
    throw new HostValidationError(violations);
  }

  // External review #3 P2 #3: Object.freeze(new Map(...)) freezes
  // the Map *object* (you can't add new properties via assignment)
  // but does NOT lock down Map.set / Map.delete / Map.clear — those
  // operate on the internal slot, not on object properties. Code
  // holding the ValidatedHost could mutate consumerGraph /
  // apiRefOwners between createHost() and activate(), changing
  // activation order or owner attribution after validation. Wrap
  // every returned Map in a truly-immutable shim that throws on
  // mutation attempts.
  return Object.freeze({
    plugins: Object.freeze([...config.plugins]),
    source: config.source,
    consumerGraph: freezeGraphMap(consumerGraph),
    contributorGraph: freezeGraphMap(contributorGraph),
    apiRefOwners: immutableMap(apiRefOwners),
    extensionPointOwners: immutableMap(extensionPointOwners),
    accessControlRegistry,
  });
}

function freezeGraphMap(
  m: Map<string, string[]>,
): ReadonlyMap<string, readonly string[]> {
  const out = new Map<string, readonly string[]>();
  for (const [k, v] of m) {
    out.set(k, Object.freeze([...v]));
  }
  return immutableMap(out);
}

/**
 * Wrap a Map in a runtime-immutable shim. The returned object has
 * the read-only Map surface (get / has / entries / keys / values /
 * forEach / size / Symbol.iterator) and throws on every mutator
 * (set / delete / clear). Object.freeze prevents replacement of
 * the methods themselves.
 *
 * External review #3 P2 #3: previously returned `Object.freeze(new
 * Map(...))`, which TypeScript treats as `ReadonlyMap` but at
 * runtime exposed the full mutation API. Code holding the
 * `ValidatedHost` could `(host.consumerGraph as Map<...>).set(...)`
 * and change activation order after validation. This shim closes
 * that escape hatch.
 */
function immutableMap<K, V>(source: ReadonlyMap<K, V>): ReadonlyMap<K, V> {
  const internal = new Map(source);
  const refuse = (op: string) => () => {
    throw new TypeError(
      `Cannot ${op} on an immutable host graph map — createHost's ` +
        `output is read-only after validation runs`,
    );
  };
  const out: ReadonlyMap<K, V> & {
    set: () => never;
    delete: () => never;
    clear: () => never;
  } = {
    get: (k: K) => internal.get(k),
    has: (k: K) => internal.has(k),
    get size() {
      return internal.size;
    },
    entries: () => internal.entries(),
    keys: () => internal.keys(),
    values: () => internal.values(),
    forEach: (cb, thisArg) => internal.forEach(cb, thisArg),
    [Symbol.iterator]: () => internal[Symbol.iterator](),
    set: refuse("set"),
    delete: refuse("delete"),
    clear: refuse("clear"),
  };
  return Object.freeze(out);
}

/**
 * Type re-exports for callers that don't want to import from
 * @plugin/core directly.
 */
export type { ApiRef, ExtensionPoint, Plugin };

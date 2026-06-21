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
 * Phase 1 (this file) checks, all BEFORE any activate() runs:
 *   - plugin id uniqueness + id grammar (no "." or "/" — both are
 *     reserved separators in qualified / extension ids)
 *   - apiRef id uniqueness (no two plugins claim the same ApiRef)
 *   - extensionPoint id uniqueness (no two plugins own the same point)
 *   - server-action qualified-name uniqueness
 *   - state-machine qualified-name uniqueness
 *   - table SQL-name uniqueness
 *   - realtime topic uniqueness
 *   - auditEmitter channel uniqueness
 *   - config section-name uniqueness (sections are a global namespace)
 *   - `consumes` ApiRefs all resolve to a plugin's contributed apiRefs
 *   - `contributesTo` extension points all resolve to a plugin's
 *     contributed extensionPoints
 *
 * The rule: every cross-plugin namespace a second plugin could collide
 * on is checked here, so the collision surfaces as a HostValidationError
 * with no partial activation — never as a throw partway through
 * activate() after createHost has returned a ValidatedHost.
 */
import type { ApiRef, ExtensionPoint, Plugin } from "@plugin/core";
import { isStateMachineSpec, tableSqlName } from "@plugin/core";
import { AccessControlRegistry } from "./accessControl/registry.js";
import { validateAccessControlGraph } from "./accessControl/graphValidator.js";
import type { Source } from "./source.js";

export interface HostConfig {
  readonly plugins: readonly Plugin[];
  readonly source: Source;
}

export interface ValidatedHost {
  readonly plugins: readonly Plugin[];
  readonly source: Source;
   
  readonly consumerGraph: ReadonlyMap<string, readonly string[]>;
   
  readonly contributorGraph: ReadonlyMap<string, readonly string[]>;
   
  readonly apiRefOwners: ReadonlyMap<string, string>;
   
  readonly extensionPointOwners: ReadonlyMap<string, string>;
   
  readonly accessControlRegistry: AccessControlRegistry;
}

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

export function createHost(config: HostConfig): ValidatedHost {
  const violations: string[] = [];

  const pluginsById = new Map<string, Plugin>();
  const apiRefOwners = new Map<string, string>();
  const extensionPointOwners = new Map<string, string>();
  const auditEmittersOwners = new Map<string, string>();
  const serverActionOwners = new Map<string, string>();
  const stateMachineOwners = new Map<string, string>();
  const tableOwners = new Map<string, string>();
  const realtimeTopicOwners = new Map<string, string>();
  const sectionOwners = new Map<string, string>();

  for (const plugin of config.plugins) {

    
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

    

    
    if (typeof plugin.id !== "string" || plugin.id.length === 0) {
      violations.push(
        `plugin with __plugin brand has missing or non-string id — definePlugin() rejects this, so this object was constructed by hand`,
      );
      continue;
    }

    

    
    
    if (plugin.id.includes(".")) {
      violations.push(
        `plugin "${plugin.id}" id contains "." — plugin ids may not contain ` +
          `"." (reserved as the qualified-name separator). This handcrafted ` +
          `__plugin brand bypassed definePlugin's id-grammar check.`,
      );
      continue;
    }
    if (plugin.id.includes("/")) {
      violations.push(
        `plugin "${plugin.id}" id contains "/" — plugin ids may not contain ` +
          `"/" (it separates pluginId from name in extension ids "${"${pluginId}/${name}"}", ` +
          `so a "/" makes the boundary ambiguous and lets two plugins mint the ` +
          `same extension id). This handcrafted __plugin brand bypassed ` +
          `definePlugin's id-grammar check.`,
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

    if (pluginsById.has(plugin.id)) {
      violations.push(
        `duplicate plugin id "${plugin.id}" — two plugins cannot share an id`,
      );
      continue;
    }
    pluginsById.set(plugin.id, plugin);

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

    // Config section names are a GLOBAL namespace: ctx.config.get scopes
    // reads by section name across all plugins, so two plugins declaring
    // the same section key would collide. composeSchema enforces this, but
    // only during activate() — catching it here keeps Phase 1's "no
    // conflicts before any plugin code runs" guarantee (the collision
    // otherwise surfaces partway through activation, after createHost has
    // returned a ValidatedHost).
    for (const section of Object.keys(plugin.contributes.sections ?? {})) {
      const existingOwner = sectionOwners.get(section);
      if (existingOwner !== undefined) {
        violations.push(
          `config section "${section}" is contributed by both "${existingOwner}" and "${plugin.id}" — section names are a global namespace and must be unique across plugins`,
        );
        continue;
      }
      sectionOwners.set(section, plugin.id);
    }
  }

  

  
  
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

  
  
  const consumerGraph = new Map<string, string[]>();
  const contributorGraph = new Map<string, string[]>();
  for (const plugin of pluginsById.values()) {
    consumerGraph.set(plugin.id, []);
    contributorGraph.set(plugin.id, []);
  }

  for (const plugin of pluginsById.values()) {
    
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
        continue; 
      }
      if (owner === plugin.id) {
        violations.push(
          `plugin "${plugin.id}" optionally consumes its own ApiRef "${ref.id}" — that's a cycle of length 1; drop the declaration`,
        );
        continue;
      }
      consumerGraph.get(plugin.id)!.push(owner);
    }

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

export type { ApiRef, ExtensionPoint, Plugin };

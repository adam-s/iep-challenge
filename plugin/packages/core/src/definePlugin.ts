/**
 * The plugin factory. Every plugin's `src/index.ts` calls this and
 * default-exports the result.
 *
 * Per the design doc section 6, the plugin is a VALUE — not a
 * side-effect of import. The manifest is pure data the host can inspect
 * before any plugin code runs. `definePlugin()` does nothing more than
 * freeze the manifest and brand it so the host can verify it came
 * through the factory.
 *
 * Lifted in spirit (not in code) from
 * `@backstage/frontend-plugin-api.createFrontendPlugin` — same shape:
 * pure manifest, freeze-and-brand, no side effects.
 */
import type { Plugin, PluginContributes, PluginManifest } from "./types.js";

/**
 * Container fields of `PluginContributes` that hold arrays we
 * must freeze so the host's manifest validation cannot be
 * bypassed by post-validation mutation (push/splice after
 * createHost ran). Listed explicitly (not via Object.keys) so
 * the freeze surface is part of the typed contract.
 */
const CONTRIBUTES_ARRAY_FIELDS = [
  "apiRefs",
  "extensionPoints",
  "contributesTo",
  "routes",
  "apiRoutes",
  "realtime",
  "extensions",
  "auditEmitters",
  "navItems",
  "widgets",
  "permissions",
  "backgroundJobs",
] as const satisfies ReadonlyArray<keyof PluginContributes>;

/**
 * Record-shaped contribution fields (keyed by local name). We
 * freeze the record itself so a post-validation handler cannot
 * add a new key, AND for contract-bearing fields (serverActions)
 * we deep-freeze each value so a caller cannot mutate
 * `action.policy` / `action.targetShape` / `action.name` after
 * the graph validator inspected them.
 *
 * `tables` / `stateMachines` values are opaque framework objects
 * (Drizzle tables, xstate machines) whose internals are not
 * contract surfaces — deep-freezing them risks breaking their
 * runtime behavior (Drizzle attaches Symbols, xstate caches
 * transition tables). They're frozen at the record level only.
 */
const CONTRIBUTES_RECORD_FIELDS = [
  "serverActions",
  "tables",
  "stateMachines",
  "sections",
  "migrations",
] as const satisfies ReadonlyArray<keyof PluginContributes>;

/**
 * Record fields whose VALUES carry contract-bearing fields the
 * graph validator inspects. Deep-frozen so a post-validation
 * caller cannot mutate action.policy, action.targetShape, or
 * action.policy.requires after the validator ran. Subset of
 * CONTRIBUTES_RECORD_FIELDS.
 */
const CONTRIBUTES_DEEP_FROZEN_VALUE_RECORDS: ReadonlySet<string> = new Set([
  "serverActions",
]);

/**
 * Recursively freeze a JSON-shaped value: plain objects + arrays
 * are frozen along with every reachable child. Class instances
 * (anything whose prototype isn't Object.prototype / Array.prototype)
 * are left alone — Drizzle Tables, xstate machines, Date, etc. carry
 * private internals that break under deep-freezing.
 *
 * Used for: ServerAction specs (policy / targetShape / name are JSON-
 * shaped), access-control DSL entries (PolicyDef.requires nested
 * expressions), persona/node/predicate definitions.
 */
function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  if (Object.isFrozen(value)) return value;
  // Class instances bail: deep-freezing a class instance can break
  // it (Date.prototype.setX, xstate snapshot caches, etc.). The
  // heuristic: only recurse into plain Object / Array.
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== Array.prototype && proto !== null) {
    return value;
  }
  if (Array.isArray(value)) {
    for (const item of value) deepFreeze(item);
  } else {
    for (const key of Object.keys(value)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return Object.freeze(value) as T;
}

/**
 * Deep-freeze the manifest's mutable surface so post-validation
 * tampering surfaces as a TypeError at the call site. The
 * threat model: code that successfully passes a plugin to
 * createHost should not be able to add a new apiRef / server
 * action / policy / table AFTER validation ran — that would
 * register a contribution the graph never validated.
 *
 * The freeze is structural (arrays and records) — leaf VALUES
 * (Drizzle Table instances, xstate machine specs, ApiRef tokens)
 * are NOT frozen, since they're opaque module-level objects
 * outside this factory's responsibility.
 */
function freezeContributes(contributes: PluginContributes): PluginContributes {
  const out: Record<string, unknown> = { ...contributes };
  for (const field of CONTRIBUTES_ARRAY_FIELDS) {
    const value = (contributes as Record<string, unknown>)[field];
    if (Array.isArray(value)) {
      out[field] = Object.freeze([...value]);
    }
  }
  for (const field of CONTRIBUTES_RECORD_FIELDS) {
    const value = (contributes as Record<string, unknown>)[field];
    if (
      value !== null &&
      typeof value === "object" &&
      !Array.isArray(value)
    ) {
      const copy = { ...(value as Record<string, unknown>) };
      // For contract-bearing value records (serverActions), deep-
      // freeze each value so a caller cannot mutate action.policy /
      // action.targetShape / action.policy.requires after the graph
      // validator inspected them. External review #3 P1.
      if (CONTRIBUTES_DEEP_FROZEN_VALUE_RECORDS.has(field)) {
        for (const key of Object.keys(copy)) {
          deepFreeze(copy[key]);
        }
      }
      out[field] = Object.freeze(copy);
    }
  }
  // Access-control is the most mutation-sensitive — every
  // subfield is data the boot graph validator consults. Freeze
  // each array AND each item AND every reachable child (policy
  // requires expressions nest one or more levels deep — `edge`
  // forms carry an inner object the validator inspects).
  const ac = contributes.accessControl;
  if (ac !== undefined) {
    out.accessControl = Object.freeze({
      ...(ac.personaKinds !== undefined
        ? { personaKinds: deepFreezeArray(ac.personaKinds) }
        : {}),
      ...(ac.nodeKinds !== undefined
        ? { nodeKinds: deepFreezeArray(ac.nodeKinds) }
        : {}),
      ...(ac.predicates !== undefined
        ? { predicates: deepFreezeArray(ac.predicates) }
        : {}),
      ...(ac.edgeProjections !== undefined
        ? { edgeProjections: deepFreezeArray(ac.edgeProjections) }
        : {}),
      ...(ac.policies !== undefined
        ? { policies: deepFreezeArray(ac.policies) }
        : {}),
    });
  }
  return Object.freeze(out) as PluginContributes;
}

function deepFreezeArray<T>(arr: ReadonlyArray<T>): ReadonlyArray<T> {
  // External review #3 P1: items are JSON-shaped objects whose
  // nested fields (PolicyDef.requires.edge.predicate, etc.) the
  // graph validator inspects. Shallow-freeze was insufficient —
  // a caller could mutate the inner `requires` object after
  // validation. deepFreeze recurses into plain Object / Array
  // children only (Drizzle / xstate instances bail).
  const copy = arr.map((item) => deepFreeze(item)) as T[];
  return Object.freeze(copy);
}

/**
 * Construct a typed plugin value from its manifest.
 *
 * The returned object is frozen — manifest fields are immutable from
 * the moment definePlugin() returns. Use plugin overrides at compose
 * time (in `apps/host/src/plugins.ts`) for per-deploy customization,
 * not by mutating the value after the fact.
 *
 * @example
 *   export default definePlugin({
 *     id: "gates",
 *     version: "1.0.0",
 *     contributes: {
 *       sections: { gates: c.list(Gate).merge("keyed") },
 *       permissions: ["gates:edit"],
 *     },
 *     activate(ctx) {
 *       ctx.pluginMetadata.getId(); // "gates"
 *     },
 *   });
 */
export function definePlugin(manifest: PluginManifest): Plugin {
  if (!manifest.id || typeof manifest.id !== "string") {
    throw new TypeError(
      "definePlugin: `id` is required and must be a non-empty string",
    );
  }
  // External review #3 P1 #2: forbid `.` in plugin ids. The
  // qualified-name namespace is `${pluginId}.${localName}` for
  // topics, state machines, server actions, and policies. Per-call
  // scope checks in ServerActionRegistry test `name.startsWith(
  // "${callerPluginId}.")` to gate cross-plugin access. If a plugin
  // id can contain a dot, plugin `a` would pass the prefix check
  // for resources owned by plugin `a.b` (e.g. topic `a.b.topic`),
  // bypassing ownership. Reserving the dot for the separator closes
  // the ambiguity at the only point that matters — registration.
  if (manifest.id.includes(".")) {
    throw new TypeError(
      `definePlugin: plugin id "${manifest.id}" contains a "." — plugin ` +
        `ids may not contain "." (the dot is reserved as the qualified-` +
        `name separator; ambiguous prefixes would let one plugin claim ` +
        `another plugin's owned resources). Use a different separator ` +
        `(kebab-case or _).`,
    );
  }
  if (!manifest.version || typeof manifest.version !== "string") {
    throw new TypeError(
      "definePlugin: `version` is required and must be a non-empty string",
    );
  }
  if (manifest.contributes === undefined || manifest.contributes === null) {
    throw new TypeError(
      "definePlugin: `contributes` is required (use {} for an empty plugin)",
    );
  }
  // Structural deep-freeze of contributes so post-createHost
  // mutation (push to apiRefs, add a policy after validation
  // ran, etc.) is a runtime TypeError rather than a silent
  // bypass of the boot graph validator. Manifest-level fields
  // (`consumes` array, `extends`, etc.) are also frozen.
  return Object.freeze({
    ...manifest,
    contributes: freezeContributes(manifest.contributes),
    ...(manifest.consumes !== undefined
      ? { consumes: Object.freeze([...manifest.consumes]) }
      : {}),
    ...(manifest.optionalConsumes !== undefined
      ? { optionalConsumes: Object.freeze([...manifest.optionalConsumes]) }
      : {}),
    __plugin: true as const,
  });
}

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

const CONTRIBUTES_RECORD_FIELDS = [
  "serverActions",
  "tables",
  "stateMachines",
  "sections",
  "migrations",
] as const satisfies ReadonlyArray<keyof PluginContributes>;

const CONTRIBUTES_DEEP_FROZEN_VALUE_RECORDS: ReadonlySet<string> = new Set([
  "serverActions",
]);

function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  if (Object.isFrozen(value)) return value;

  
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

      
      
      if (CONTRIBUTES_DEEP_FROZEN_VALUE_RECORDS.has(field)) {
        for (const key of Object.keys(copy)) {
          deepFreeze(copy[key]);
        }
      }
      out[field] = Object.freeze(copy);
    }
  }

  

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

  

  
  const copy = arr.map((item) => deepFreeze(item)) as T[];
  return Object.freeze(copy);
}

export function definePlugin(manifest: PluginManifest): Plugin {
  if (!manifest.id || typeof manifest.id !== "string") {
    throw new TypeError(
      "definePlugin: `id` is required and must be a non-empty string",
    );
  }

  

  

  
  if (manifest.id.includes(".")) {
    throw new TypeError(
      `definePlugin: plugin id "${manifest.id}" contains a "." — plugin ` +
        `ids may not contain "." (the dot is reserved as the qualified-` +
        `name separator; ambiguous prefixes would let one plugin claim ` +
        `another plugin's owned resources). Use a different separator ` +
        `(kebab-case or _).`,
    );
  }
  // Same reasoning for "/": extension ids are minted as
  // `${kind}:${pluginId}/${name}`, so a "/" in a plugin id makes the
  // pluginId/name boundary ambiguous — plugin "a/b" + ext "c" and plugin
  // "a" + ext "b/c" both mint "a/b/c", and the second plugin silently
  // collides. Forbidding "/" here closes that at the source, mirroring
  // the "." guard.
  if (manifest.id.includes("/")) {
    throw new TypeError(
      `definePlugin: plugin id "${manifest.id}" contains a "/" — plugin ` +
        `ids may not contain "/" (it separates pluginId from name in ` +
        `extension ids; an ambiguous boundary would let one plugin's ` +
        `extension id collide with another's). Use a different separator ` +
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

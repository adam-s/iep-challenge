/**
 * createFrontendModule — inject extensions into *another* plugin without
 * forking it. Mirrors Backstage's `createFrontendModule`: a module names a
 * target `pluginId` and contributes extensions that the app folds in under
 * that plugin's namespace (so a module's extension can also override one of
 * the target plugin's by sharing its id). The frontend sibling of
 * `createBackendModule`.
 */
import type { AnyExtensionDefinition } from "./extensions.js";

const FRONTEND_MODULE = "@keystone/FrontendModule";

export interface FrontendModule {
  readonly $$type: typeof FRONTEND_MODULE;
  /** The plugin this module augments; its extensions are namespaced under this id. */
  readonly pluginId: string;
  readonly extensions: ReadonlyArray<AnyExtensionDefinition>;
}

const PLUGIN_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function createFrontendModule(options: {
  readonly pluginId: string;
  readonly extensions?: ReadonlyArray<AnyExtensionDefinition>;
}): FrontendModule {
  if (!PLUGIN_ID.test(options.pluginId)) {
    throw new TypeError(
      `createFrontendModule: pluginId "${options.pluginId}" must be lowercase/digits/dashes`,
    );
  }
  return Object.freeze({
    $$type: FRONTEND_MODULE,
    pluginId: options.pluginId,
    extensions: Object.freeze([...(options.extensions ?? [])]),
  });
}

export function isFrontendModule(value: unknown): value is FrontendModule {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { $$type?: unknown }).$$type === FRONTEND_MODULE
  );
}

/**
 * createFrontendPlugin — the plugin value. A plugin is pure data: an id,
 * a bag of extension definitions, and its route refs (internal +
 * external). It has no side effects on import; the app collects plugins
 * and wires them. Mirrors Backstage's `createFrontendPlugin`.
 */
import type { AnyExtensionDefinition } from "./extensions.js";
import type { RouteRef, SubRouteRef, ExternalRouteRef } from "./routing.js";

const FRONTEND_PLUGIN = "@keystone/FrontendPlugin";

export type PluginRoutes = Record<string, RouteRef<never> | RouteRef<any> | SubRouteRef<any>>;
export type PluginExternalRoutes = Record<string, ExternalRouteRef<any>>;

export interface FrontendPlugin<
  TRoutes extends PluginRoutes = {},
  TExternalRoutes extends PluginExternalRoutes = {},
> {
  readonly $$type: typeof FRONTEND_PLUGIN;
  readonly pluginId: string;
  readonly extensions: ReadonlyArray<AnyExtensionDefinition>;
  readonly routes: TRoutes;
  readonly externalRoutes: TExternalRoutes;
}

export type AnyFrontendPlugin = FrontendPlugin<PluginRoutes, PluginExternalRoutes>;

export interface CreateFrontendPluginOptions<
  TRoutes extends PluginRoutes,
  TExternalRoutes extends PluginExternalRoutes,
> {
  readonly pluginId: string;
  readonly extensions?: ReadonlyArray<AnyExtensionDefinition>;
  readonly routes?: TRoutes;
  readonly externalRoutes?: TExternalRoutes;
}

const PLUGIN_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function createFrontendPlugin<
  TRoutes extends PluginRoutes = {},
  TExternalRoutes extends PluginExternalRoutes = {},
>(
  options: CreateFrontendPluginOptions<TRoutes, TExternalRoutes>,
): FrontendPlugin<TRoutes, TExternalRoutes> {
  if (!PLUGIN_ID.test(options.pluginId)) {
    throw new TypeError(
      `createFrontendPlugin: pluginId "${options.pluginId}" must be lowercase/digits/dashes (no '.' or '/')`,
    );
  }
  return Object.freeze({
    $$type: FRONTEND_PLUGIN,
    pluginId: options.pluginId,
    extensions: Object.freeze([...(options.extensions ?? [])]),
    routes: Object.freeze({ ...(options.routes ?? {}) }) as TRoutes,
    externalRoutes: Object.freeze({ ...(options.externalRoutes ?? {}) }) as TExternalRoutes,
  });
}

export function isFrontendPlugin(value: unknown): value is AnyFrontendPlugin {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { $$type?: unknown }).$$type === FRONTEND_PLUGIN
  );
}

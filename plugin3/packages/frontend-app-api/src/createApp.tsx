/**
 * createApp — assemble plugins into a running app.
 *
 * Pipeline:
 *   1. collect extensions: built-in spine + each plugin's + app overrides
 *      (deduped by id, last wins — that's how an app swaps the chrome);
 *   2. resolve config + disabled flags into specs;
 *   3. build the attachment tree (errors on a misconfigured graph);
 *   4. instantiate bottom-up;
 *   5. harvest the utility-API factories into the ApiRegistry, then
 *      register the framework's RouteResolutionApi (built from the
 *      instantiated routes) so useRouteRef works at render.
 *
 * Invariant for plugin authors: an extension factory may read `inputs`
 * and `config` at instantiation, but must only touch `apis` at render
 * (the registry is finalized after the tree is built).
 */
import type { ReactElement } from "react";
import {
  coreExtensionData,
  extensionId,
  routeResolutionApiRef,
  type AnyExtensionDefinition,
  type AnyFrontendPlugin,
  type AnyRouteRef,
  type AnyRouteRefParams,
  type ConfigSchema,
  type ExtensionAttachTo,
  type ExternalRouteRef,
  type FrontendModule,
} from "@keystone/frontend-plugin-api";
import { readConfig, type Config } from "@keystone/config";
import { ApiRegistry } from "./ApiRegistry.js";
import { buildAppTree, instantiateAppTree, makeSpec, type AppNodeSpec } from "./appTree.js";
import { buildRouteResolution, type RouteBindings } from "./routeResolution.js";
import { createBuiltinExtensions } from "./builtins.js";

/** Per-extension overrides read from `app.extensions.<id>` in app-config. */
interface ExtensionOverride {
  readonly disabled?: boolean;
  readonly config?: unknown;
  readonly attachTo?: ExtensionAttachTo;
}

export interface BindRoutesContext {
  bind<TParams extends AnyRouteRefParams>(
    externalRef: ExternalRouteRef<TParams>,
    targetRef: AnyRouteRef,
  ): void;
}

export interface CreateAppOptions {
  readonly plugins: ReadonlyArray<AnyFrontendPlugin>;
  /** Modules that inject extensions into existing plugins (namespaced under their target pluginId). */
  readonly modules?: ReadonlyArray<FrontendModule>;
  /** App-level extensions; namespace "app". Override built-ins by id (e.g. "app/layout"). */
  readonly extensions?: ReadonlyArray<AnyExtensionDefinition>;
  /**
   * App config. Either a plain object or a Config. Read for per-extension
   * overrides at `app.extensions.<id>`: `{ disabled, config, attachTo }`.
   */
  readonly config?: Config | Record<string, unknown>;
  readonly bindRoutes?: (ctx: BindRoutesContext) => void;
}

export interface KeystoneApp {
  readonly element: ReactElement;
  readonly apis: ApiRegistry;
}

export function createApp(options: CreateAppOptions): KeystoneApp {
  const apis = new ApiRegistry();
  const config = toConfig(options.config);
  const extensionsConfig = config.getOptionalConfig("app.extensions");

  // 1. collect specs, last-wins by id.
  const specsById = new Map<string, AppNodeSpec>();
  const add = (ext: AnyExtensionDefinition, namespace: string) => {
    const id = extensionId(ext, namespace);
    const override = readOverride(extensionsConfig, id);
    specsById.set(
      id,
      makeSpec(ext, namespace, {
        config: resolveConfig(ext, override.config),
        ...(override.disabled !== undefined ? { disabled: override.disabled } : {}),
        ...(override.attachTo !== undefined ? { attachTo: override.attachTo } : {}),
      }),
    );
  };

  for (const builtin of createBuiltinExtensions({ apis })) {
    add(builtin, builtin.name === undefined ? "root" : "app");
  }
  for (const plugin of options.plugins) {
    for (const ext of plugin.extensions) add(ext, plugin.pluginId);
  }
  // Modules fold in after plugins, under their target pluginId — so a module
  // extension can also override a plugin's by sharing its id (last-wins).
  for (const mod of options.modules ?? []) {
    for (const ext of mod.extensions) add(ext, mod.pluginId);
  }
  for (const ext of options.extensions ?? []) add(ext, "app");

  // 2 + 3. build the tree.
  const tree = buildAppTree([...specsById.values()]);

  // 4. instantiate.
  const rootInstance = instantiateAppTree(tree, apis);

  // 5a. harvest api factories contributed at root:apis.
  for (const apiNode of tree.root.attachments.get("apis") ?? []) {
    const factory = apiNode.instance?.get(coreExtensionData.apiFactory);
    if (factory !== undefined) apis.register(factory);
  }

  // 5b. resolve route bindings + register the RouteResolutionApi.
  const bindings: RouteBindings = new Map();
  options.bindRoutes?.({
    bind: (externalRef, targetRef) => {
      bindings.set(externalRef as ExternalRouteRef<AnyRouteRefParams>, targetRef);
    },
  });
  apis.set(routeResolutionApiRef, buildRouteResolution(tree, bindings));

  const element = rootInstance.get(coreExtensionData.reactElement);
  if (element === undefined) {
    throw new Error("createApp: the root extension did not produce a React element");
  }
  return { element, apis };
}

function toConfig(input: Config | Record<string, unknown> | undefined): Config {
  if (input === undefined) return readConfig({});
  // A Config exposes getOptionalConfig; a plain object does not.
  if (typeof (input as Config).getOptionalConfig === "function") return input as Config;
  return readConfig(input as Record<string, unknown>);
}

function readOverride(extensionsConfig: Config | undefined, id: string): ExtensionOverride {
  const c = extensionsConfig?.getOptionalConfig(id);
  if (c === undefined) return {};
  const disabled = c.getOptionalBoolean("disabled");
  const rawConfig = c.getOptional("config");
  const attachToCfg = c.getOptionalConfig("attachTo");
  return {
    ...(disabled !== undefined ? { disabled } : {}),
    ...(rawConfig !== undefined ? { config: rawConfig } : {}),
    ...(attachToCfg !== undefined
      ? { attachTo: { id: attachToCfg.getString("id"), input: attachToCfg.getString("input") } }
      : {}),
  };
}

function resolveConfig(ext: AnyExtensionDefinition, raw: unknown): unknown {
  const schema = ext.configSchema as ConfigSchema<unknown> | undefined;
  if (schema === undefined) return raw ?? {};
  return raw === undefined ? schema.defaultValue : schema.parse(raw);
}

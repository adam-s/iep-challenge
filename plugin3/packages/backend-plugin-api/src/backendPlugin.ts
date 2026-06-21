/**
 * createBackendPlugin / createBackendModule — declarative registration,
 * from Backstage. The `register(reg)` callback runs eagerly at creation
 * (it has no injected deps; it only records intent): which extension
 * points the plugin owns, and a single `registerInit({ deps, init })`
 * that names the services (and, for modules, extension points) it needs.
 * The backend resolves the graph and calls `init(deps)` later, in order.
 */
import type { SchemaNode } from "@keystone/config-schema";
import type { AnyExtensionPoint, ExtensionPoint } from "./extensionPoint.js";
import type { AnyServiceRef } from "./services.js";

export type InitDeps = Record<string, AnyServiceRef | AnyExtensionPoint>;
export type InitDepInstances<TDeps extends InitDeps> = {
  [K in keyof TDeps]: TDeps[K]["T"];
};

export interface BackendRegistrationPoints {
  registerExtensionPoint<T>(ref: ExtensionPoint<T>, impl: T): void;
  registerInit<TDeps extends InitDeps>(opts: {
    readonly deps: TDeps;
    init(deps: InitDepInstances<TDeps>): Promise<void> | void;
  }): void;
}

export interface ModuleRegistrationPoints extends BackendRegistrationPoints {}

export interface InternalRegistration {
  readonly pluginId: string;
  readonly moduleId: string | undefined;
  /** The plugin's contributed config section schema (plugins only; keyed by pluginId at boot). */
  readonly config: SchemaNode | undefined;
  readonly extensionPoints: ReadonlyArray<{ ref: AnyExtensionPoint; impl: unknown }>;
  readonly init: {
    readonly deps: InitDeps;
    func(deps: Record<string, unknown>): Promise<void> | void;
  };
}

const BACKEND_FEATURE = "@keystone/BackendFeature";

export interface RegistrationsFeature {
  readonly $$type: typeof BACKEND_FEATURE;
  readonly featureType: "registrations";
  getRegistration(): InternalRegistration;
}

/** A BackendFeature is anything the backend can `add()`: a plugin, a module, or a service factory. */
export type BackendFeature = RegistrationsFeature | { readonly featureType: "service" };

function runRegister(
  pluginId: string,
  moduleId: string | undefined,
  config: SchemaNode | undefined,
  register: (reg: BackendRegistrationPoints) => void,
): InternalRegistration {
  const extensionPoints: Array<{ ref: AnyExtensionPoint; impl: unknown }> = [];
  let init: InternalRegistration["init"] | undefined;

  register({
    registerExtensionPoint(ref, impl) {
      extensionPoints.push({ ref, impl });
    },
    registerInit(opts) {
      if (init !== undefined) {
        throw new Error(
          `${moduleId ? `module "${pluginId}/${moduleId}"` : `plugin "${pluginId}"`}: ` +
            `registerInit must be called exactly once`,
        );
      }
      init = { deps: opts.deps, func: opts.init as (deps: Record<string, unknown>) => Promise<void> | void };
    },
  });

  if (init === undefined) {
    throw new Error(
      `${moduleId ? `module "${pluginId}/${moduleId}"` : `plugin "${pluginId}"`}: ` +
        `register() must call registerInit()`,
    );
  }
  return Object.freeze({
    pluginId,
    moduleId,
    config,
    extensionPoints: Object.freeze(extensionPoints),
    init,
  });
}

export function createBackendPlugin(options: {
  readonly pluginId: string;
  /** This plugin's config section schema (`c.object({...})`); resolved + injected as coreServices.config. */
  readonly config?: SchemaNode;
  register(reg: BackendRegistrationPoints): void;
}): RegistrationsFeature {
  const registration = runRegister(options.pluginId, undefined, options.config, options.register);
  return Object.freeze({
    $$type: BACKEND_FEATURE,
    featureType: "registrations",
    getRegistration: () => registration,
  });
}

export function createBackendModule(options: {
  readonly pluginId: string;
  readonly moduleId: string;
  register(reg: ModuleRegistrationPoints): void;
}): RegistrationsFeature {
  const registration = runRegister(options.pluginId, options.moduleId, undefined, options.register);
  return Object.freeze({
    $$type: BACKEND_FEATURE,
    featureType: "registrations",
    getRegistration: () => registration,
  });
}

export function isRegistrationsFeature(value: unknown): value is RegistrationsFeature {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { $$type?: unknown }).$$type === BACKEND_FEATURE &&
    (value as { featureType?: unknown }).featureType === "registrations"
  );
}

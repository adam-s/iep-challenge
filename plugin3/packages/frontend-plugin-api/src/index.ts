/**
 * @keystone/frontend-plugin-api — the frontend contract surface.
 * Everything a plugin author imports to declare extensions, blueprints,
 * APIs, routes, and the plugin itself. No wiring here; the app-api
 * package consumes these to assemble the running app.
 */
export {
  createExtension,
  createExtensionDataRef,
  createExtensionInput,
  isExtensionDataRef,
  isExtensionDefinition,
  extensionId,
} from "./extensions.js";
export type {
  ExtensionDataRef,
  ExtensionDataValue,
  AnyExtensionDataRef,
  ExtensionInput,
  ExtensionInputConfig,
  ExtensionDataContainer,
  ResolvedExtensionInputs,
  ExtensionAttachTo,
  ExtensionFactoryContext,
  ExtensionDefinition,
  AnyExtensionDefinition,
  CreateExtensionOptions,
  ConfigSchema,
} from "./extensions.js";

export { coreExtensionData } from "./coreExtensionData.js";
export type { NavItemData, IconComponent } from "./coreExtensionData.js";

export {
  createExtensionBlueprint,
  PageBlueprint,
  NavItemBlueprint,
  ApiBlueprint,
  apiExtension,
} from "./blueprints.js";
export type {
  ExtensionBlueprint,
  CreateExtensionBlueprintOptions,
  PageBlueprintParams,
  NavItemBlueprintParams,
} from "./blueprints.js";

export { createApiRef, createApiFactory, isApiRef } from "./apis.js";
export type { ApiRef, AnyApiRef, ApiHolder, ApiFactory, AnyApiFactory } from "./apis.js";

export {
  createRouteRef,
  createSubRouteRef,
  createExternalRouteRef,
  isRouteRef,
  isSubRouteRef,
  isExternalRouteRef,
} from "./routing.js";
export type {
  RouteRef,
  SubRouteRef,
  ExternalRouteRef,
  AnyRouteRef,
  AnyRouteRefParams,
} from "./routing.js";

export { createFrontendPlugin, isFrontendPlugin } from "./plugin.js";
export type {
  FrontendPlugin,
  AnyFrontendPlugin,
  PluginRoutes,
  PluginExternalRoutes,
  CreateFrontendPluginOptions,
} from "./plugin.js";

export { createFrontendModule, isFrontendModule } from "./module.js";
export type { FrontendModule } from "./module.js";

export {
  ApiProvider,
  useApi,
  useApiHolder,
  useRouteRef,
  routeResolutionApiRef,
  identityApiRef,
  useIdentity,
  configApiRef,
  eventsApiRef,
  createBrowserEventsApi,
} from "./hooks.js";
export type { RouteResolutionApi, IdentityApi, SwitchablePersona, EventsApi } from "./hooks.js";
export type { Config } from "@keystone/config";

// The isomorphic rights core, re-exported so frontends afford from the same
// evaluator the backend enforces with.
export { evaluate, policy, kindIn, all, any, not, equals, edge, principalKind, principalId, target } from "@keystone/rights";
export type { Principal, Policy, Decision, Edge } from "@keystone/rights";

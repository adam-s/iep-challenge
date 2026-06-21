/**
 * @keystone/frontend-app-api — the wiring engine. An app entrypoint
 * imports `createApp`, hands it the plugins, and renders the result.
 */
export { createApp } from "./createApp.js";
export type { CreateAppOptions, KeystoneApp, BindRoutesContext } from "./createApp.js";

export { ApiRegistry } from "./ApiRegistry.js";

export {
  buildAppTree,
  instantiateAppTree,
  makeSpec,
} from "./appTree.js";
export type { AppTree, AppNode, AppNodeSpec, AppNodeInstance } from "./appTree.js";

export { buildRouteResolution } from "./routeResolution.js";
export type { RouteBindings } from "./routeResolution.js";

export { createBuiltinExtensions } from "./builtins.js";

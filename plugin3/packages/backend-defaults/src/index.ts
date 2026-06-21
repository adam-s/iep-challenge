/**
 * @keystone/backend-defaults — createBackend + the default core-service
 * implementations. App backends import `createBackend`; advanced callers
 * can import individual pieces to compose a custom backend.
 */
export { createBackend } from "./createBackend.js";
export type { ConfigLayerInput, CreateBackendOptions, KeystoneBackend } from "./createBackend.js";

export { defaultServiceFactories, LifecycleController } from "./services.js";
export type { DefaultServiceOptions } from "./services.js";

// Re-export the config helpers so backend apps have one import site.
export { readConfig, emptyConfig } from "@keystone/config";
export { loadConfigFile } from "@keystone/config/node";
export type { Config } from "@keystone/config";

export { rootHttpRouterServiceRef } from "./rootHttpRouter.js";
export type { RootHttpRouterService } from "./rootHttpRouter.js";
export { deadlineSweeperPlugin, runSweep, type SweepDeps } from "./deadlineSweeper.js";

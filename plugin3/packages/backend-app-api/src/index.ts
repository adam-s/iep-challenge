/**
 * @keystone/backend-app-api — the backend wiring engine. App backends
 * use `@keystone/backend-defaults`'s `createBackend` (defaults wired in);
 * this package exposes the lower-level `createSpecializedBackend` and the
 * `ServiceRegistry` for tests and custom assemblies.
 */
export { createSpecializedBackend } from "./createBackend.js";
export type { Backend, RootLifecycleController } from "./createBackend.js";
export { ServiceRegistry } from "./ServiceRegistry.js";

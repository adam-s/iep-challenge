/**
 * @keystone/backend-plugin-api — the backend contract surface. A backend
 * plugin author imports these to declare services, plugins, modules, and
 * extension points. Wiring lives in @keystone/backend-app-api.
 */
export {
  createServiceRef,
  createServiceFactory,
  isServiceRef,
  isServiceFactory,
} from "./services.js";
export type {
  ServiceRef,
  AnyServiceRef,
  ServiceScope,
  ServiceFactory,
  AnyServiceFactory,
  ServiceDeps,
  DepInstances,
  CreateServiceFactoryOptions,
} from "./services.js";

export { createExtensionPoint, isExtensionPoint } from "./extensionPoint.js";
export type { ExtensionPoint, AnyExtensionPoint } from "./extensionPoint.js";

export {
  createBackendPlugin,
  createBackendModule,
  isRegistrationsFeature,
} from "./backendPlugin.js";
export type {
  BackendFeature,
  RegistrationsFeature,
  InternalRegistration,
  BackendRegistrationPoints,
  ModuleRegistrationPoints,
  InitDeps,
  InitDepInstances,
} from "./backendPlugin.js";

export { coreServices } from "./coreServices.js";
export type {
  RootConfigService,
  ConfigService,
  RootConfigResolutionService,
  LoggerService,
  LifecycleService,
  RootLifecycleService,
  DatabaseService,
  DrizzleClient,
  HttpRouterService,
  PluginMetadataService,
  HeaderBag,
  AuthService,
  AccessControlService,
  AuditEvent,
  StoredAuditEvent,
  AuditorService,
  DeadlineNotice,
  DeadlineSpec,
  StoredDeadline,
  DeadlinesService,
  EventsService,
} from "./coreServices.js";

export {
  router,
  mergeRouters,
  publicProcedure,
  protectedProcedure,
  TRPCError,
} from "./trpc.js";
export type { TrpcContext, AnyRouter } from "./trpc.js";

// Re-export the isomorphic rights core so backends have one import site.
export {
  evaluate,
  policy,
  kindIn,
  all,
  any,
  not,
  equals,
  edge,
  principalKind,
  principalId,
  target,
} from "@keystone/rights";
export type { Principal, Policy, Decision, Expr, EvalContext, Edge } from "@keystone/rights";

/**
 * Service references + factories — the backend DI primitives, from
 * Backstage's `@backstage/backend-plugin-api`.
 *
 * A `ServiceRef<T>` is an identity + phantom contract + scope. A
 * `ServiceFactory` builds an implementation from its declared `deps`.
 * Scope governs lifetime + visibility:
 *   - 'root'   : one instance for the whole backend; may depend only on
 *                other root services.
 *   - 'plugin' : one instance *per plugin*; may depend on root + plugin
 *                services. A `createRootContext` step runs once per
 *                factory to build shared state, then `factory` runs once
 *                per plugin with that context.
 * The registry (in backend-app-api) resolves the graph and enforces the
 * root-can't-depend-on-plugin rule.
 */

export type ServiceScope = "root" | "plugin";

const SERVICE_REF = "@keystone/ServiceRef";
const SERVICE_FACTORY = "@keystone/ServiceFactory";

export interface ServiceRef<T, TScope extends ServiceScope = ServiceScope> {
  readonly $$type: typeof SERVICE_REF;
  readonly id: string;
  readonly scope: TScope;
  /** phantom — the service contract type */
  readonly T: T;
}

export type AnyServiceRef = ServiceRef<unknown, ServiceScope>;

export function createServiceRef<T, TScope extends ServiceScope = "plugin">(opts: {
  readonly id: string;
  readonly scope?: TScope;
}): ServiceRef<T, TScope> {
  if (typeof opts?.id !== "string" || opts.id.length === 0) {
    throw new TypeError("createServiceRef: `id` is required and must be a non-empty string");
  }
  return Object.freeze({
    $$type: SERVICE_REF,
    id: opts.id,
    scope: (opts.scope ?? "plugin") as TScope,
    get T(): T {
      throw new Error("ServiceRef.T is a phantom type and must not be read at runtime");
    },
  });
}

export function isServiceRef(value: unknown): value is AnyServiceRef {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { $$type?: unknown }).$$type === SERVICE_REF
  );
}

export type ServiceDeps = Record<string, AnyServiceRef>;
export type DepInstances<TDeps extends ServiceDeps> = {
  [K in keyof TDeps]: TDeps[K]["T"];
};

export interface ServiceFactory<T = unknown, TContext = unknown> {
  readonly $$type: typeof SERVICE_FACTORY;
  readonly featureType: "service";
  readonly service: AnyServiceRef;
  readonly scope: ServiceScope;
  readonly deps: ServiceDeps;
  /** Plugin-scoped only: build shared context once per factory from root deps. */
  createRootContext?(deps: Record<string, unknown>): Promise<TContext> | TContext;
  factory(deps: Record<string, unknown>, context: TContext): Promise<T> | T;
}

export type AnyServiceFactory = ServiceFactory<unknown, unknown>;

export interface CreateServiceFactoryOptions<
  T,
  TScope extends ServiceScope,
  TDeps extends ServiceDeps,
  TContext,
> {
  readonly service: ServiceRef<T, TScope>;
  readonly deps?: TDeps;
  createRootContext?(deps: DepInstances<TDeps>): Promise<TContext> | TContext;
  factory(deps: DepInstances<TDeps>, context: TContext): Promise<T> | T;
}

/** Deps a root-scoped factory may declare — root services only (compile-time mirror of the runtime guard). */
export type RootServiceDeps = Record<string, ServiceRef<unknown, "root">>;

// Root factory: deps are constrained to root-scoped services at the type level.
export function createServiceFactory<T, TDeps extends RootServiceDeps = {}, TContext = undefined>(
  options: CreateServiceFactoryOptions<T, "root", TDeps, TContext>,
): ServiceFactory<T, TContext>;
// Plugin factory: deps may be any scope.
export function createServiceFactory<T, TDeps extends ServiceDeps = {}, TContext = undefined>(
  options: CreateServiceFactoryOptions<T, "plugin", TDeps, TContext>,
): ServiceFactory<T, TContext>;
export function createServiceFactory<
  T,
  TScope extends ServiceScope,
  TDeps extends ServiceDeps = {},
  TContext = undefined,
>(
  options: CreateServiceFactoryOptions<T, TScope, TDeps, TContext>,
): ServiceFactory<T, TContext> {
  const deps = (options.deps ?? {}) as ServiceDeps;
  if (options.service.scope === "root") {
    for (const [name, ref] of Object.entries(deps)) {
      if (ref.scope !== "root") {
        throw new TypeError(
          `createServiceFactory("${options.service.id}"): a root-scoped service may only depend on ` +
            `root-scoped services, but dep "${name}" ("${ref.id}") is plugin-scoped`,
        );
      }
    }
  }
  return Object.freeze({
    $$type: SERVICE_FACTORY,
    featureType: "service",
    service: options.service,
    scope: options.service.scope,
    deps,
    ...(options.createRootContext !== undefined
      ? {
          createRootContext: options.createRootContext as NonNullable<
            ServiceFactory<T, TContext>["createRootContext"]
          >,
        }
      : {}),
    factory: options.factory as ServiceFactory<T, TContext>["factory"],
  });
}

export function isServiceFactory(value: unknown): value is AnyServiceFactory {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { $$type?: unknown }).$$type === SERVICE_FACTORY
  );
}

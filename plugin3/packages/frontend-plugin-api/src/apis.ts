/**
 * Utility APIs — the cross-plugin service seam on the frontend.
 *
 * Reimplemented from Backstage's `core-plugin-api` ApiRef/ApiFactory.
 * A plugin declares an `ApiRef<T>` (an identity + phantom contract type),
 * and provides an `ApiFactory` that builds the implementation from its
 * declared `deps` (other ApiRefs). The app's ApiRegistry resolves the
 * dependency graph topologically; components read implementations with
 * `useApi(ref)`.
 *
 * On our stack a frontend API is typically a thin client that calls the
 * backend over HTTP — the same ApiRef the component depends on hides
 * whether the impl is local or a fetch wrapper.
 */

const API_REF = "@keystone/ApiRef";

export interface ApiRef<T, TId extends string = string> {
  readonly $$type: typeof API_REF;
  readonly id: TId;
  /** phantom — the API contract type */
  readonly T: T;
}

export type AnyApiRef = ApiRef<unknown, string>;

/**
 * Create an ApiRef. Backstage form: `createApiRef<T>().with({ id })`.
 * Convention for ids: `plugin.<pluginId>.<service>` or `core.<service>`.
 */
export function createApiRef<T>(): {
  with<TId extends string>(opts: { id: TId }): ApiRef<T, TId>;
} {
  return {
    with<TId extends string>(opts: { id: TId }): ApiRef<T, TId> {
      if (typeof opts?.id !== "string" || opts.id.length === 0) {
        throw new TypeError("createApiRef: `id` is required and must be a non-empty string");
      }
      return Object.freeze({
        $$type: API_REF,
        id: opts.id,
        get T(): T {
          throw new Error("ApiRef.T is a phantom type and must not be read at runtime");
        },
      });
    },
  };
}

export function isApiRef(value: unknown): value is AnyApiRef {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { $$type?: unknown }).$$type === API_REF
  );
}

/** Read-side handle the wiring layer hands to factories and components. */
export interface ApiHolder {
  get<T>(ref: ApiRef<T>): T | undefined;
}

export interface ApiFactory<
  TApi,
  TImpl extends TApi = TApi,
  TDeps extends Record<string, unknown> = {},
> {
  readonly api: ApiRef<TApi>;
  readonly deps: { readonly [K in keyof TDeps]: ApiRef<TDeps[K]> };
  factory(deps: TDeps): TImpl;
}

export type AnyApiFactory = ApiFactory<unknown, unknown, Record<string, unknown>>;

/** Identity helper that preserves the precise factory type for inference. */
export function createApiFactory<
  TApi,
  TImpl extends TApi,
  TDeps extends Record<string, unknown> = {},
>(factory: ApiFactory<TApi, TImpl, TDeps>): ApiFactory<TApi, TImpl, TDeps>;
/** Convenience overload: a dependency-free instance. */
export function createApiFactory<TApi, TImpl extends TApi>(
  api: ApiRef<TApi>,
  instance: TImpl,
): ApiFactory<TApi, TImpl, {}>;
export function createApiFactory(
  factoryOrApi: AnyApiFactory | AnyApiRef,
  instance?: unknown,
): AnyApiFactory {
  if (isApiRef(factoryOrApi)) {
    const api = factoryOrApi;
    return { api, deps: {}, factory: () => instance };
  }
  return factoryOrApi;
}

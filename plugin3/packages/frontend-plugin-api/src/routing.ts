/**
 * Routing refs — reimplemented from Backstage's RouteRef family.
 *
 * Plugins never hardcode URLs. They declare a `RouteRef` for each page
 * they own, and an `ExternalRouteRef` for each cross-plugin destination
 * they want to link to. The app binds external refs to concrete internal
 * refs at `createApp` time (`bindRoutes`). At render, `useRouteRef(ref)`
 * resolves the ref to a path through the RouteResolutionApi.
 *
 *   RouteRef        — an absolute internal route a plugin owns
 *   SubRouteRef     — a relative path beneath a parent RouteRef
 *   ExternalRouteRef— a destination another plugin owns; app-bound
 */

const ROUTE_REF = "@keystone/RouteRef";
const SUB_ROUTE_REF = "@keystone/SubRouteRef";
const EXTERNAL_ROUTE_REF = "@keystone/ExternalRouteRef";

export type AnyRouteRefParams = { [param in string]: string } | undefined;

export interface RouteRef<TParams extends AnyRouteRefParams = undefined> {
  readonly $$type: typeof ROUTE_REF;
  readonly T: TParams;
  readonly params: ReadonlyArray<string>;
}

export interface SubRouteRef<TParams extends AnyRouteRefParams = undefined> {
  readonly $$type: typeof SUB_ROUTE_REF;
  readonly T: TParams;
  readonly parent: RouteRef<AnyRouteRefParams>;
  readonly path: string;
  readonly params: ReadonlyArray<string>;
}

export interface ExternalRouteRef<TParams extends AnyRouteRefParams = undefined> {
  readonly $$type: typeof EXTERNAL_ROUTE_REF;
  readonly T: TParams;
  readonly params: ReadonlyArray<string>;
  readonly optional: boolean;
  readonly defaultTarget: string | undefined;
}

export type AnyRouteRef =
  | RouteRef<AnyRouteRefParams>
  | SubRouteRef<AnyRouteRefParams>
  | ExternalRouteRef<AnyRouteRefParams>;

type ParamsObject<TParamKey extends string> = [TParamKey] extends [never]
  ? undefined
  : { [K in TParamKey]: string };

export function createRouteRef<const TParamKey extends string = never>(config?: {
  readonly params?: ReadonlyArray<TParamKey>;
}): RouteRef<ParamsObject<TParamKey>> {
  return Object.freeze({
    $$type: ROUTE_REF,
    params: Object.freeze([...(config?.params ?? [])]),
    get T(): ParamsObject<TParamKey> {
      throw new Error("RouteRef.T is a phantom type and must not be read at runtime");
    },
  }) as RouteRef<ParamsObject<TParamKey>>;
}

export function createSubRouteRef<const TParamKey extends string = never>(
  parent: RouteRef<AnyRouteRefParams>,
  config: {
    readonly path: string;
    readonly params?: ReadonlyArray<TParamKey>;
  },
): SubRouteRef<ParamsObject<TParamKey>> {
  if (!config.path.startsWith("/")) {
    throw new TypeError(`createSubRouteRef: path "${config.path}" must start with "/"`);
  }
  const params = Object.freeze([...parent.params, ...(config.params ?? [])]);
  return Object.freeze({
    $$type: SUB_ROUTE_REF,
    parent,
    path: config.path,
    params,
    get T(): ParamsObject<TParamKey> {
      throw new Error("SubRouteRef.T is a phantom type and must not be read at runtime");
    },
  }) as SubRouteRef<ParamsObject<TParamKey>>;
}

export function createExternalRouteRef<const TParamKey extends string = never>(config?: {
  readonly params?: ReadonlyArray<TParamKey>;
  readonly optional?: boolean;
  readonly defaultTarget?: string;
}): ExternalRouteRef<ParamsObject<TParamKey>> {
  return Object.freeze({
    $$type: EXTERNAL_ROUTE_REF,
    params: Object.freeze([...(config?.params ?? [])]),
    optional: config?.optional ?? false,
    defaultTarget: config?.defaultTarget,
    get T(): ParamsObject<TParamKey> {
      throw new Error("ExternalRouteRef.T is a phantom type and must not be read at runtime");
    },
  }) as ExternalRouteRef<ParamsObject<TParamKey>>;
}

export function isRouteRef(v: unknown): v is RouteRef<AnyRouteRefParams> {
  return typeof v === "object" && v !== null && (v as { $$type?: unknown }).$$type === ROUTE_REF;
}
export function isSubRouteRef(v: unknown): v is SubRouteRef<AnyRouteRefParams> {
  return typeof v === "object" && v !== null && (v as { $$type?: unknown }).$$type === SUB_ROUTE_REF;
}
export function isExternalRouteRef(v: unknown): v is ExternalRouteRef<AnyRouteRefParams> {
  return (
    typeof v === "object" && v !== null && (v as { $$type?: unknown }).$$type === EXTERNAL_ROUTE_REF
  );
}

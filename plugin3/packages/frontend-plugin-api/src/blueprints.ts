/**
 * Blueprints — templated extension factories, from Backstage's
 * `createExtensionBlueprint`. A blueprint bakes in the kind-specific
 * boilerplate (attachTo, output refs, the data-yielding factory) so a
 * plugin author passes only the small payload they care about:
 *
 *     PageBlueprint.make({ name: "home", params: { path: "/", element } })
 *
 * `.make()` is the common path. `.makeWithOverrides()` lets an author
 * add inputs/output/config and wrap the original factory — the escape
 * hatch for the rare extension that needs more than the template gives.
 */
import {
  createExtension,
  type AnyExtensionDataRef,
  type ExtensionAttachTo,
  type ExtensionDefinition,
  type ExtensionFactoryContext,
  type ExtensionInput,
  type ExtensionDataValue,
} from "./extensions.js";
import { coreExtensionData, type IconComponent, type NavItemData } from "./coreExtensionData.js";
import type { ReactElement } from "react";
import type { AnyApiFactory, ApiFactory } from "./apis.js";
import type { AnyRouteRef, RouteRef, AnyRouteRefParams } from "./routing.js";

// ─────────────────────────────────────────────────── createExtensionBlueprint ──

export interface ExtensionBlueprint<
  TParams,
  UOutput extends AnyExtensionDataRef,
  TInputs extends Record<string, ExtensionInput>,
> {
  readonly kind: string;
  make<TName extends string>(args: {
    readonly name?: TName;
    readonly attachTo?: ExtensionAttachTo;
    readonly disabled?: boolean;
    readonly params: TParams;
  }): ExtensionDefinition<UOutput, TInputs, unknown>;

  makeWithOverrides<
    UNewOutput extends AnyExtensionDataRef,
    TExtraInputs extends Record<string, ExtensionInput> = {},
  >(args: {
    readonly name?: string;
    readonly attachTo?: ExtensionAttachTo;
    readonly disabled?: boolean;
    /** Extra inputs to declare on this extension (e.g. a contributable `cards` slot). Merged with the blueprint's. */
    readonly inputs?: TExtraInputs;
    readonly output: ReadonlyArray<UNewOutput>;
    factory(
      originalFactory: (params: TParams) => Iterable<ExtensionDataValue>,
      ctx: ExtensionFactoryContext<TInputs & TExtraInputs, unknown>,
    ): Iterable<ExtensionDataValue>;
  }): ExtensionDefinition<UNewOutput, TInputs & TExtraInputs, unknown>;
}

export interface CreateExtensionBlueprintOptions<
  TParams,
  UOutput extends AnyExtensionDataRef,
  TInputs extends Record<string, ExtensionInput>,
> {
  readonly kind: string;
  readonly attachTo: ExtensionAttachTo;
  readonly inputs?: TInputs;
  readonly output: ReadonlyArray<UOutput>;
  factory(
    params: TParams,
    ctx: ExtensionFactoryContext<TInputs, unknown>,
  ): Iterable<ExtensionDataValue>;
}

export function createExtensionBlueprint<
  TParams,
  UOutput extends AnyExtensionDataRef,
  TInputs extends Record<string, ExtensionInput> = {},
>(
  options: CreateExtensionBlueprintOptions<TParams, UOutput, TInputs>,
): ExtensionBlueprint<TParams, UOutput, TInputs> {
  const inputs = (options.inputs ?? {}) as TInputs;
  return {
    kind: options.kind,
    make({ name, attachTo, disabled, params }) {
      return createExtension<UOutput, TInputs, unknown>({
        kind: options.kind,
        ...(name !== undefined ? { name } : {}),
        attachTo: attachTo ?? options.attachTo,
        ...(disabled !== undefined ? { disabled } : {}),
        inputs,
        output: options.output,
        factory: (ctx) => options.factory(params, ctx),
      });
    },
    makeWithOverrides<
      UNewOutput extends AnyExtensionDataRef,
      TExtraInputs extends Record<string, ExtensionInput> = {},
    >(args: {
      readonly name?: string;
      readonly attachTo?: ExtensionAttachTo;
      readonly disabled?: boolean;
      readonly inputs?: TExtraInputs;
      readonly output: ReadonlyArray<UNewOutput>;
      factory(
        originalFactory: (params: TParams) => Iterable<ExtensionDataValue>,
        ctx: ExtensionFactoryContext<TInputs & TExtraInputs, unknown>,
      ): Iterable<ExtensionDataValue>;
    }): ExtensionDefinition<UNewOutput, TInputs & TExtraInputs, unknown> {
      return createExtension<UNewOutput, TInputs & TExtraInputs, unknown>({
        kind: options.kind,
        ...(args.name !== undefined ? { name: args.name } : {}),
        attachTo: args.attachTo ?? options.attachTo,
        ...(args.disabled !== undefined ? { disabled: args.disabled } : {}),
        inputs: { ...inputs, ...(args.inputs ?? {}) } as TInputs & TExtraInputs,
        output: args.output,
        factory: (ctx) =>
          args.factory(
            (params: TParams) =>
              options.factory(params, ctx as ExtensionFactoryContext<TInputs, unknown>),
            ctx,
          ),
      });
    },
  };
}

// ─────────────────────────────────────────────────────────────── PageBlueprint ──

export interface PageBlueprintParams {
  readonly path: string;
  readonly element: ReactElement;
  readonly routeRef?: RouteRef<AnyRouteRefParams>;
  readonly title?: string;
}

export const PageBlueprint = createExtensionBlueprint<
  PageBlueprintParams,
  | typeof coreExtensionData.reactElement
  | typeof coreExtensionData.routePath
  | ReturnType<typeof coreExtensionData.routeRef.optional>
  | ReturnType<typeof coreExtensionData.title.optional>
>({
  kind: "page",
  attachTo: { id: "app/routes", input: "routes" },
  output: [
    coreExtensionData.reactElement,
    coreExtensionData.routePath,
    coreExtensionData.routeRef.optional(),
    coreExtensionData.title.optional(),
  ],
  *factory(params) {
    yield coreExtensionData.reactElement.with(params.element);
    yield coreExtensionData.routePath.with(params.path);
    if (params.routeRef) yield coreExtensionData.routeRef.with(params.routeRef);
    if (params.title !== undefined) yield coreExtensionData.title.with(params.title);
  },
});

// ──────────────────────────────────────────────────────────── NavItemBlueprint ──

export interface NavItemBlueprintParams {
  readonly routeRef: AnyRouteRef;
  readonly label: string;
  readonly icon?: IconComponent;
  readonly order?: number;
  readonly section?: string;
}

export const NavItemBlueprint = createExtensionBlueprint<
  NavItemBlueprintParams,
  typeof coreExtensionData.navItem
>({
  kind: "nav-item",
  attachTo: { id: "app/nav", input: "items" },
  output: [coreExtensionData.navItem],
  *factory(params) {
    const item: NavItemData = {
      label: params.label,
      routeRef: params.routeRef,
      ...(params.icon !== undefined ? { icon: params.icon } : {}),
      ...(params.order !== undefined ? { order: params.order } : {}),
      ...(params.section !== undefined ? { section: params.section } : {}),
    };
    yield coreExtensionData.navItem.with(item);
  },
});

// ──────────────────────────────────────────────────────────────── ApiBlueprint ──

export const ApiBlueprint = createExtensionBlueprint<
  AnyApiFactory,
  typeof coreExtensionData.apiFactory
>({
  kind: "api",
  attachTo: { id: "root", input: "apis" },
  output: [coreExtensionData.apiFactory],
  *factory(params) {
    yield coreExtensionData.apiFactory.with(params);
  },
});

/** Typed convenience wrapper so `ApiBlueprint.make` keeps the factory's generics. */
export function apiExtension<TApi, TImpl extends TApi, TDeps extends Record<string, unknown>>(
  name: string,
  params: ApiFactory<TApi, TImpl, TDeps>,
): ExtensionDefinition {
  return ApiBlueprint.make({ name, params: params as AnyApiFactory });
}

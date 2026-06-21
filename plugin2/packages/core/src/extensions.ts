/**
 * Frontend extension system — lifted in shape from Backstage's
 * @backstage/frontend-plugin-api.
 *
 * Why a SECOND extension primitive (the framework already has
 * createExtensionPoint for cross-plugin contributions): the existing
 * extensionPoint is owner-driven — one plugin owns the point, others
 * contribute against it, the owner consumes the aggregated set. That
 * shape is right for "render a Gate" plugins but wrong for UI
 * composition, where the data graph is hierarchical: a layout
 * extension has nav + content INPUTS, each of which has its own
 * children, all the way down. Backstage settled on a separate
 * `Extension` primitive with typed `attachTo` + `inputs` + `output`,
 * resolved as a directed tree at boot.
 *
 * The framework adopts that shape verbatim for UI contributions while
 * keeping createExtensionPoint for non-UI cross-plugin services.
 *
 * Core primitives:
 *   ExtensionDataRef<T>          — typed identifier for output data
 *   ExtensionInput               — what children this ext consumes
 *   ExtensionDefinition          — the extension itself
 *   createExtensionDataRef       — factory for data refs
 *   createExtensionInput         — factory for inputs
 *   createExtension              — factory for extensions
 *
 * The ExtensionRegistry in @plugin/runtime resolves the tree.
 */

export interface ExtensionDataRef<T = unknown> {
  readonly id: string;
   
  readonly _t?: T;
   
  with(value: T): ExtensionDataValue<T>;
}

export interface ExtensionDataValue<T = unknown> {
  readonly ref: ExtensionDataRef<T>;
  readonly value: T;
}

export function createExtensionDataRef<T>(args: {
  id: string;
}): ExtensionDataRef<T> {
  if (typeof args.id !== "string" || args.id.length === 0) {
    throw new TypeError(
      "createExtensionDataRef: `id` is required and must be a non-empty string",
    );
  }
  const ref: ExtensionDataRef<T> = Object.freeze({
    id: args.id,
    with(value: T) {
      return Object.freeze({ ref, value });
    },
  });
  return ref;
}

export interface ExtensionInput<
  TData extends ReadonlyArray<ExtensionDataRef<unknown>> = ReadonlyArray<
    ExtensionDataRef<unknown>
  >,
> {
  readonly extensionData: TData;
  readonly singleton: boolean;
  readonly optional: boolean;
}

export function createExtensionInput<
  TData extends ReadonlyArray<ExtensionDataRef<unknown>>,
>(args: {
  extensionData: TData;
  singleton?: boolean;
  optional?: boolean;
}): ExtensionInput<TData> {
  return Object.freeze({
    extensionData: args.extensionData,
    singleton: args.singleton ?? false,
    optional: args.optional ?? false,
  });
}

export interface ExtensionFactoryContext {
   
  readonly id: string;
   
  readonly inputs: ResolvedInputs;
   
  readonly pluginId: string;
}

export interface ResolvedInputValue {
   
  get<T>(ref: ExtensionDataRef<T>): T;
   
  getOptional<T>(ref: ExtensionDataRef<T>): T | undefined;
}

export interface ResolvedInputArray {
   
  readonly children: ReadonlyArray<ResolvedInputValue>;
   
  map<T>(ref: ExtensionDataRef<T>): readonly T[];
}

export type ResolvedInputs = Readonly<
  Record<string, ResolvedInputValue | ResolvedInputArray | undefined>
>;

export interface AttachTo {
  readonly id: string;
  readonly input: string;
}

export interface ExtensionDefinition {
   
  readonly kind?: string;
   
  readonly name: string;
   
  readonly attachTo: AttachTo;
   
  readonly disabled?: boolean;
   
  readonly inputs?: Readonly<Record<string, ExtensionInput>>;
   
  readonly output: ReadonlyArray<ExtensionDataRef<unknown>>;
   
  factory(
    ctx: ExtensionFactoryContext,
  ): Iterable<ExtensionDataValue<unknown>>;
}

export function createExtension(spec: ExtensionDefinition): ExtensionDefinition {
  if (typeof spec.name !== "string" || spec.name.length === 0) {
    throw new TypeError("createExtension: `name` is required");
  }
  if (
    typeof spec.attachTo?.id !== "string" ||
    spec.attachTo.id.length === 0 ||
    typeof spec.attachTo?.input !== "string" ||
    spec.attachTo.input.length === 0
  ) {
    throw new TypeError(
      "createExtension: `attachTo.id` + `attachTo.input` are required",
    );
  }
  const frozen: ExtensionDefinition = {
    name: spec.name,
    attachTo: Object.freeze({ ...spec.attachTo }),
    disabled: spec.disabled ?? false,
    output: Object.freeze([...spec.output]),
    factory: spec.factory,
    ...(spec.kind !== undefined ? { kind: spec.kind } : {}),
    ...(spec.inputs !== undefined
      ? { inputs: Object.freeze({ ...spec.inputs }) }
      : {}),
  };
  return Object.freeze(frozen);
}

export function extensionId(
  ext: ExtensionDefinition,
  pluginId: string,
): string {
  if (ext.kind !== undefined && ext.kind.length > 0) {
    return `${ext.kind}:${pluginId}/${ext.name}`;
  }
  return `${pluginId}/${ext.name}`;
}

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

/**
 * Typed reference to a piece of data an extension emits. The phantom
 * T parameter preserves the data's type through factory + input
 * resolution.
 */
export interface ExtensionDataRef<T = unknown> {
  readonly id: string;
  /** Phantom — never read at runtime. */
  readonly _t?: T;
  /** Construct a typed (ref, value) tuple emitted from a factory. */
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

/**
 * Declared input slot on an extension. The factory receives a
 * resolved view of every child extension that attached to this slot.
 *
 * - `singleton: true`  → at most one child attaches; factory gets
 *   the child's outputs directly (`inputs.foo.get(dataRef)`).
 * - `singleton: false` → multiple children attach; factory gets an
 *   array (`inputs.foo.map(child => child.get(dataRef))`).
 * - `optional: true`   → no children attaching is fine; `singleton`
 *   form returns `undefined`.
 */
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

/**
 * What the factory receives at boot. `inputs` is a name → resolved
 * view; the shape depends on the input's singleton flag.
 */
export interface ExtensionFactoryContext {
  /** Stable string id assigned by the host (kind/name/plugin). */
  readonly id: string;
  /** Resolved inputs, keyed by input name. */
  readonly inputs: ResolvedInputs;
  /** Plugin id this extension belongs to (or "core" for host-owned). */
  readonly pluginId: string;
}

/**
 * View of one resolved input slot. The factory uses .get(ref) for
 * singleton inputs (returns the value); non-singleton inputs use
 * .map(...) or .all() to iterate every attached child.
 */
export interface ResolvedInputValue {
  /** Get one child's data for a specific data ref. Throws if not present. */
  get<T>(ref: ExtensionDataRef<T>): T;
  /** Get one child's data for a ref, or undefined if not present. */
  getOptional<T>(ref: ExtensionDataRef<T>): T | undefined;
}

export interface ResolvedInputArray {
  /** Every attached child's outputs, in attachment order. */
  readonly children: ReadonlyArray<ResolvedInputValue>;
  /** Convenience: map each child's outputs to one ref's value. */
  map<T>(ref: ExtensionDataRef<T>): readonly T[];
}

export type ResolvedInputs = Readonly<
  Record<string, ResolvedInputValue | ResolvedInputArray | undefined>
>;

/**
 * Where an extension plugs into the tree. The id is the parent
 * extension's full id; the input is the parent's input slot name.
 */
export interface AttachTo {
  readonly id: string;
  readonly input: string;
}

export interface ExtensionDefinition {
  /** Categorical kind (e.g. "layout", "page", "nav-item"). Optional. */
  readonly kind?: string;
  /** Local name within the kind (e.g. "audiences" for kind "page"). */
  readonly name: string;
  /** Where this extension attaches in the tree. */
  readonly attachTo: AttachTo;
  /** Whether this extension is disabled (won't be added to the tree). */
  readonly disabled?: boolean;
  /** Slots this extension declares for children to attach to. */
  readonly inputs?: Readonly<Record<string, ExtensionInput>>;
  /** Data refs this extension's factory emits. */
  readonly output: ReadonlyArray<ExtensionDataRef<unknown>>;
  /**
   * Pure function that builds the extension's outputs from its
   * resolved inputs. Runs once per host boot (or per re-bind on
   * config change in future).
   */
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

/**
 * Compute the full id for an extension. Same algorithm as Backstage:
 * `${kind}:${pluginId}/${name}` when kind is set; otherwise
 * `${pluginId}/${name}`. Used as the lookup key in the registry.
 */
export function extensionId(
  ext: ExtensionDefinition,
  pluginId: string,
): string {
  if (ext.kind !== undefined && ext.kind.length > 0) {
    return `${ext.kind}:${pluginId}/${ext.name}`;
  }
  return `${pluginId}/${ext.name}`;
}

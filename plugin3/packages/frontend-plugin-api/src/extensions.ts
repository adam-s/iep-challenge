/**
 * The frontend extension system — reimplemented clean from Backstage's
 * `@backstage/frontend-plugin-api` (Apache-2.0), adapted to our stack.
 *
 * The model: the running app is a directed tree of *extensions*. Each
 * extension declares
 *   - an `attachTo` parent + named input,
 *   - the `inputs` it consumes from its own children,
 *   - the `output` data it produces, and
 *   - a pure `factory` that, given resolved inputs + config + apis,
 *     yields its output data.
 *
 * Extensions exchange typed values through `ExtensionDataRef`s — the
 * lingua franca. The app-api package (`@keystone/frontend-app-api`)
 * resolves the attachment graph and instantiates the tree top-down.
 *
 * Divergences from Backstage, all deliberate and minor:
 *   - data refs carry their value via a `.with(value)` call rather than
 *     being directly callable (simpler, friendlier to `Object.freeze`);
 *   - the conditional-type machinery is lighter — runtime semantics
 *     (singleton vs array inputs, get-by-ref) are exact, the generic
 *     surface is good-enough rather than the full Backstage gymnastics.
 */

// ───────────────────────────────────────────────────────────── data refs ──

const EXTENSION_DATA_REF = "@keystone/ExtensionDataRef";
const EXTENSION_DATA_VALUE = "@keystone/ExtensionDataValue";

export interface ExtensionDataValue<T = unknown, TId extends string = string> {
  readonly $$type: typeof EXTENSION_DATA_VALUE;
  readonly id: TId;
  readonly value: T;
}

export interface ExtensionDataRef<
  T = unknown,
  TId extends string = string,
  TConfig extends { optional?: true } = {},
> {
  readonly $$type: typeof EXTENSION_DATA_REF;
  readonly id: TId;
  /** phantom — carries the data type for inference, never read at runtime */
  readonly T: T;
  readonly config: TConfig;
  /** Produce a value bound to this ref, for a factory to `yield`. */
  with(value: T): ExtensionDataValue<T, TId>;
  /** Mark this ref optional when used as a required output / input datum. */
  optional(): ExtensionDataRef<T, TId, TConfig & { optional: true }>;
}

export type AnyExtensionDataRef = ExtensionDataRef<unknown, string, { optional?: true }>;

/**
 * Create a typed data ref. Two-step like Backstage so the type is
 * supplied at `createExtensionDataRef<T>()` and the id at `.with({id})`.
 */
export function createExtensionDataRef<T>(): {
  with<TId extends string>(opts: { id: TId }): ExtensionDataRef<T, TId>;
} {
  return {
    with<TId extends string>(opts: { id: TId }): ExtensionDataRef<T, TId> {
      return makeDataRef<T, TId, {}>(opts.id, {});
    },
  };
}

function makeDataRef<T, TId extends string, TConfig extends { optional?: true }>(
  id: TId,
  config: TConfig,
): ExtensionDataRef<T, TId, TConfig> {
  if (typeof id !== "string" || id.length === 0) {
    throw new TypeError("createExtensionDataRef: `id` is required and must be a non-empty string");
  }
  const ref: ExtensionDataRef<T, TId, TConfig> = {
    $$type: EXTENSION_DATA_REF,
    id,
    config,
    get T(): T {
      throw new Error("ExtensionDataRef.T is a phantom type and must not be read at runtime");
    },
    with(value: T): ExtensionDataValue<T, TId> {
      return Object.freeze({ $$type: EXTENSION_DATA_VALUE, id, value });
    },
    optional() {
      return makeDataRef<T, TId, TConfig & { optional: true }>(id, {
        ...config,
        optional: true,
      });
    },
  };
  return Object.freeze(ref);
}

export function isExtensionDataRef(value: unknown): value is AnyExtensionDataRef {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { $$type?: unknown }).$$type === EXTENSION_DATA_REF
  );
}

// ──────────────────────────────────────────────────────────────── inputs ──

const EXTENSION_INPUT = "@keystone/ExtensionInput";

export interface ExtensionInputConfig {
  /** Exactly one extension may attach; the resolved value is a single container (or undefined if optional). */
  readonly singleton: boolean;
  /** Only meaningful with singleton: the input may be left unattached. */
  readonly optional: boolean;
}

export interface ExtensionInput<
  UData extends AnyExtensionDataRef = AnyExtensionDataRef,
  TConfig extends ExtensionInputConfig = ExtensionInputConfig,
> {
  readonly $$type: typeof EXTENSION_INPUT;
  readonly extensionData: ReadonlyArray<UData>;
  readonly config: TConfig;
}

export function createExtensionInput<
  UData extends AnyExtensionDataRef,
  const TConfig extends { singleton?: boolean; optional?: boolean } = {},
>(
  extensionData: ReadonlyArray<UData>,
  config?: TConfig,
): ExtensionInput<
  UData,
  {
    singleton: TConfig extends { singleton: true } ? true : false;
    optional: TConfig extends { optional: true } ? true : false;
  }
> {
  return Object.freeze({
    $$type: EXTENSION_INPUT,
    extensionData: Object.freeze([...extensionData]),
    config: Object.freeze({
      singleton: config?.singleton ?? false,
      optional: config?.optional ?? false,
    }),
  }) as never;
}

/**
 * A resolved attachment: one child extension's output, queried by ref.
 * `node` is the child's app-node identity (id), useful for diagnostics.
 */
export interface ExtensionDataContainer<UData extends AnyExtensionDataRef = AnyExtensionDataRef> {
  readonly node: { readonly id: string };
  get<TId extends string, T>(ref: ExtensionDataRef<T, TId>): T | undefined;
  [Symbol.iterator](): Iterator<ExtensionDataValue>;
  /** internal — the data refs this container actually carries */
  readonly $refs: ReadonlyArray<UData>;
}

/** Maps an inputs record to the shape the factory receives. */
export type ResolvedExtensionInputs<
  TInputs extends Record<string, ExtensionInput>,
> = {
  [K in keyof TInputs]: TInputs[K]["config"]["singleton"] extends true
    ? TInputs[K]["config"]["optional"] extends true
      ? ExtensionDataContainer<TInputs[K]["extensionData"][number]> | undefined
      : ExtensionDataContainer<TInputs[K]["extensionData"][number]>
    : ReadonlyArray<ExtensionDataContainer<TInputs[K]["extensionData"][number]>>;
};

// ──────────────────────────────────────────────────────────── extensions ──

const EXTENSION = "@keystone/ExtensionDefinition";

export interface ExtensionAttachTo {
  readonly id: string;
  readonly input: string;
}

import type { ApiHolder } from "./apis.js";

export interface ExtensionFactoryContext<
  TInputs extends Record<string, ExtensionInput>,
  TConfig,
> {
  readonly node: { readonly id: string };
  readonly apis: ApiHolder;
  readonly config: TConfig;
  readonly inputs: ResolvedExtensionInputs<TInputs>;
}

export interface ExtensionDefinition<
  UOutput extends AnyExtensionDataRef = AnyExtensionDataRef,
  TInputs extends Record<string, ExtensionInput> = {},
  TConfig = unknown,
> {
  readonly $$type: typeof EXTENSION;
  readonly kind: string | undefined;
  readonly name: string | undefined;
  readonly attachTo: ExtensionAttachTo;
  readonly disabled: boolean;
  readonly inputs: TInputs;
  readonly output: ReadonlyArray<UOutput>;
  readonly configSchema?: ConfigSchema<TConfig>;
  factory(
    ctx: ExtensionFactoryContext<TInputs, TConfig>,
  ): Iterable<ExtensionDataValue>;
}

export type AnyExtensionDefinition = ExtensionDefinition<
  AnyExtensionDataRef,
  Record<string, ExtensionInput>,
  unknown
>;

/**
 * A minimal config-schema seam. Real apps pass a parse function (zod,
 * our own `c`, etc.); the wiring layer calls `parse(rawConfig)` to
 * produce the typed `config` handed to the factory. Kept deliberately
 * tiny so it does not bind us to a validation library at the contract.
 */
export interface ConfigSchema<TConfig> {
  parse(raw: unknown): TConfig;
  /** the value used when no app-config entry exists for this extension */
  readonly defaultValue: TConfig;
}

export interface CreateExtensionOptions<
  UOutput extends AnyExtensionDataRef,
  TInputs extends Record<string, ExtensionInput>,
  TConfig,
> {
  readonly kind?: string;
  readonly name?: string;
  readonly attachTo: ExtensionAttachTo;
  readonly disabled?: boolean;
  readonly inputs?: TInputs;
  readonly output: ReadonlyArray<UOutput>;
  readonly configSchema?: ConfigSchema<TConfig>;
  factory(
    ctx: ExtensionFactoryContext<TInputs, TConfig>,
  ): Iterable<ExtensionDataValue>;
}

export function createExtension<
  UOutput extends AnyExtensionDataRef,
  TInputs extends Record<string, ExtensionInput> = {},
  TConfig = unknown,
>(
  options: CreateExtensionOptions<UOutput, TInputs, TConfig>,
): ExtensionDefinition<UOutput, TInputs, TConfig> {
  const { attachTo } = options;
  if (
    typeof attachTo?.id !== "string" ||
    attachTo.id.length === 0 ||
    typeof attachTo?.input !== "string" ||
    attachTo.input.length === 0
  ) {
    throw new TypeError("createExtension: `attachTo.id` + `attachTo.input` are required");
  }
  if (options.kind !== undefined) assertIdToken("kind", options.kind);
  if (options.name !== undefined) assertIdToken("name", options.name);

  const def: ExtensionDefinition<UOutput, TInputs, TConfig> = {
    $$type: EXTENSION,
    kind: options.kind,
    name: options.name,
    attachTo: Object.freeze({ ...attachTo }),
    disabled: options.disabled ?? false,
    inputs: Object.freeze({ ...(options.inputs ?? {}) }) as TInputs,
    output: Object.freeze([...options.output]),
    ...(options.configSchema !== undefined ? { configSchema: options.configSchema } : {}),
    factory: options.factory,
  };
  return Object.freeze(def);
}

export function isExtensionDefinition(value: unknown): value is AnyExtensionDefinition {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { $$type?: unknown }).$$type === EXTENSION
  );
}

/**
 * Form the fully-qualified extension id, given the owning plugin's
 * namespace. Matches Backstage: `[kind:]namespace[/name]`. An extension
 * with no `name` is the plugin's "index" extension (id == namespace,
 * optionally kind-prefixed).
 */
export function extensionId(ext: AnyExtensionDefinition, namespace: string): string {
  const base = ext.name !== undefined ? `${namespace}/${ext.name}` : namespace;
  return ext.kind !== undefined ? `${ext.kind}:${base}` : base;
}

const ID_TOKEN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;
function assertIdToken(label: string, value: string): void {
  if (!ID_TOKEN.test(value)) {
    throw new TypeError(
      `createExtension: \`${label}\` "${value}" must be lowercase/digits/dashes (no ':' or '/')`,
    );
  }
}

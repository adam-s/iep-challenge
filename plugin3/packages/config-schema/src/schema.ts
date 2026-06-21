/**
 * Schema combinator DSL — `c.*`. Ported from plugin2's `@plugin/core`
 * schema builder (DECISIONS.md D-0008: hand-rolled, not Zod, so the
 * config metadata — identity, floor, merge strategy, visibility — is
 * first-class instead of bolted on). One declaration produces:
 *   1. a static TypeScript type (the phantom T on SchemaNode → `Infer`)
 *   2. a runtime validator (.validate)
 *   3. a form descriptor (.describe) — drives a future settings UI
 *   4. merger metadata (.meta — identity, floor, default, merge strategy)
 *   5. visibility metadata (frontend / backend / secret) — NEW for the
 *      split SPA+backend: the backend projects only `frontend` leaves to
 *      the browser so secrets/infra never ship in the bundle.
 *
 * Config-tuned default semantics (the deliberate divergence from plugin2,
 * whose `.default()` only fired on `.optional()` fields):
 *   - scalar/list with `.default(v)`: a missing value resolves to `v`,
 *     regardless of optional. Defaults are the lowest-priority "layer".
 *   - a REQUIRED object that is absent validates as `{}` so its nested
 *     defaults fill in (and any nested *required* field still throws).
 *     This is why a plugin that ships no config still gets its defaults.
 *   - an `.optional()` object that is absent stays `undefined`.
 * Defaults are applied by validate() AFTER the merger has merged layers,
 * so a value present in any layer always wins over the default.
 *
 * @example
 *   const Hello = c.object({
 *     greetings: c.list(c.string()).default(["Hi"]),
 *     maxHits:   c.number().default(100).floor(),   // overlays may lower, never raise
 *     banner:    c.string().optional().frontend(),  // shipped to the SPA
 *   });
 */

export type Bindingness = "default" | "preference" | "floor";
export type ListMergeStrategy = "replace" | "keyed" | "union" | "ops";
/** Where a value may travel. Default `backend` — fail closed; opt in to `frontend`. */
export type Visibility = "frontend" | "backend" | "secret";

export interface FieldMeta {
  readonly label?: string;
  readonly description?: string;
  readonly optional?: boolean;
  readonly defaultValue?: unknown;
  readonly identity?: boolean;
  readonly bindingness?: Bindingness;
  readonly visibility?: Visibility;
  readonly widget?: string;
  readonly mergeStrategy?: ListMergeStrategy;
  readonly orderable?: boolean;
  readonly minLen?: number;
  readonly maxLen?: number;
  readonly regex?: RegExp;
  readonly gte?: number;
  readonly lte?: number;
  readonly enumValues?: readonly string[];
}

export interface FormDescriptor {
  readonly kind: SchemaKind;
  readonly label?: string;
  readonly description?: string;
  readonly optional?: boolean;
  readonly defaultValue?: unknown;
  readonly widget?: string;
  readonly fields?: Readonly<Record<string, FormDescriptor>>;
  readonly itemDescriptor?: FormDescriptor;
  readonly identityField?: string;
  readonly mergeStrategy?: ListMergeStrategy;
  readonly orderable?: boolean;
  readonly enumValues?: readonly string[];
  readonly minLen?: number;
  readonly maxLen?: number;
  readonly regex?: string;
  readonly gte?: number;
  readonly lte?: number;
  readonly identity?: boolean;
  readonly bindingness?: Bindingness;
  readonly visibility?: Visibility;
}

export type SchemaKind = "object" | "list" | "string" | "number" | "boolean" | "enum";

export class SchemaError extends Error {
  readonly path: ReadonlyArray<string | number>;
  readonly reason: string;
  readonly kind: SchemaKind;
  constructor(kind: SchemaKind, path: ReadonlyArray<string | number>, reason: string) {
    super(formatSchemaError(kind, path, reason));
    this.name = "SchemaError";
    this.kind = kind;
    this.path = path;
    this.reason = reason;
  }
  prependPath(segment: string | number): SchemaError {
    return new SchemaError(this.kind, [segment, ...this.path], this.reason);
  }
}

function formatSchemaError(
  kind: SchemaKind,
  path: ReadonlyArray<string | number>,
  reason: string,
): string {
  const pathStr = path
    .map((seg) => (typeof seg === "number" ? `[${seg}]` : `.${seg}`))
    .join("");
  return `Schema validation failed at "${pathStr}(${kind})": ${reason}`;
}

export interface SchemaNode<T = unknown> {
  readonly kind: SchemaKind;
  readonly meta: FieldMeta;
  readonly identityField: string | null;
  readonly _phantom?: T;
  validate(input: unknown): T;
  describe(): FormDescriptor;
}

interface CommonBuilder<T, B> extends SchemaNode<T> {
  label(s: string): B;
  description(s: string): B;
  widget(name: string): B;
  default(v: T): B;
  floor(): B;
  preference(): B;
  /** Mark this node (and, by inheritance, its subtree) shippable to the SPA. */
  frontend(): B;
  /** Force backend-only (overrides a `frontend` ancestor). */
  backend(): B;
  /** Backend-only and sensitive — never projected to the frontend, redact in logs. */
  secret(): B;
}

interface StringBuilder extends CommonBuilder<string, StringBuilder> {
  optional(): StringBuilder;
  identity(): StringBuilder;
  minLen(n: number): StringBuilder;
  maxLen(n: number): StringBuilder;
  regex(r: RegExp): StringBuilder;
}
interface NumberBuilder extends CommonBuilder<number, NumberBuilder> {
  optional(): NumberBuilder;
  identity(): NumberBuilder;
  gte(n: number): NumberBuilder;
  lte(n: number): NumberBuilder;
}
interface BooleanBuilder extends CommonBuilder<boolean, BooleanBuilder> {
  optional(): BooleanBuilder;
}
interface EnumBuilder<T extends string> extends CommonBuilder<T, EnumBuilder<T>> {
  optional(): EnumBuilder<T>;
}
interface ObjectBuilder<S extends Record<string, SchemaNode>>
  extends CommonBuilder<InferObject<S>, ObjectBuilder<S>> {
  optional(): ObjectBuilder<S>;
}
interface ListBuilder<T> extends CommonBuilder<readonly T[], ListBuilder<T>> {
  optional(): ListBuilder<T>;
  merge(strategy: ListMergeStrategy): ListBuilder<T>;
  orderable(): ListBuilder<T>;
}

function commonChain<T, B>(
  rebuild: (meta: FieldMeta) => B,
  meta: FieldMeta,
): Omit<CommonBuilder<T, B>, keyof SchemaNode> {
  return {
    label: (s: string) => rebuild({ ...meta, label: s }),
    description: (s: string) => rebuild({ ...meta, description: s }),
    widget: (name: string) => rebuild({ ...meta, widget: name }),
    default: (v: T) => rebuild({ ...meta, defaultValue: v }),
    floor: () => rebuild({ ...meta, bindingness: "floor" }),
    preference: () => rebuild({ ...meta, bindingness: "preference" }),
    frontend: () => rebuild({ ...meta, visibility: "frontend" }),
    backend: () => rebuild({ ...meta, visibility: "backend" }),
    secret: () => rebuild({ ...meta, visibility: "secret" }),
  };
}

const PROCEED = Symbol("proceed");
/**
 * Resolve a missing scalar/list value: a default wins; an optional-with-no-default
 * stays undefined; otherwise PROCEED and let the type validator throw (required).
 */
function applyDefault<T>(input: unknown, meta: FieldMeta): T | undefined | typeof PROCEED {
  if (input !== undefined) return PROCEED;
  if (meta.defaultValue !== undefined) return meta.defaultValue as T;
  if (meta.optional === true) return undefined;
  return PROCEED;
}

function detectIdentityField(shape: Record<string, SchemaNode> | undefined): string | null {
  if (shape === undefined) return null;
  for (const [name, child] of Object.entries(shape)) {
    if (child.meta.identity === true) return name;
  }
  return null;
}

function makeNode<T>(
  kind: SchemaKind,
  meta: FieldMeta,
  validate: (input: unknown) => T,
  describeExtra: () => Partial<FormDescriptor> = () => ({}),
  identityField: string | null = null,
): SchemaNode<T> {
  const cachedDescriptor: FormDescriptor = Object.freeze({
    kind,
    ...(meta.label !== undefined && { label: meta.label }),
    ...(meta.description !== undefined && { description: meta.description }),
    ...(meta.optional !== undefined && { optional: meta.optional }),
    ...(meta.defaultValue !== undefined && { defaultValue: meta.defaultValue }),
    ...(meta.widget !== undefined && { widget: meta.widget }),
    ...(meta.identity !== undefined && { identity: meta.identity }),
    ...(meta.minLen !== undefined && { minLen: meta.minLen }),
    ...(meta.maxLen !== undefined && { maxLen: meta.maxLen }),
    ...(meta.regex !== undefined && { regex: meta.regex.source }),
    ...(meta.gte !== undefined && { gte: meta.gte }),
    ...(meta.lte !== undefined && { lte: meta.lte }),
    ...(meta.enumValues !== undefined && { enumValues: meta.enumValues }),
    ...(meta.mergeStrategy !== undefined && { mergeStrategy: meta.mergeStrategy }),
    ...(meta.orderable !== undefined && { orderable: meta.orderable }),
    ...(meta.bindingness !== undefined && { bindingness: meta.bindingness }),
    ...(meta.visibility !== undefined && { visibility: meta.visibility }),
    ...describeExtra(),
  });
  return Object.freeze({
    kind,
    meta: Object.freeze({ ...meta }),
    identityField,
    validate,
    describe(): FormDescriptor {
      return cachedDescriptor;
    },
  });
}

function stringBuilder(meta: FieldMeta): StringBuilder {
  const node = makeNode<string>("string", meta, (input) => {
    const def = applyDefault<string>(input, meta);
    if (def !== PROCEED) return def as string;
    if (typeof input !== "string") {
      throw new SchemaError("string", [], `expected string, got ${typeof input}`);
    }
    if (meta.minLen !== undefined && input.length < meta.minLen) {
      throw new SchemaError("string", [], `length ${input.length} < min ${meta.minLen}`);
    }
    if (meta.maxLen !== undefined && input.length > meta.maxLen) {
      throw new SchemaError("string", [], `length ${input.length} > max ${meta.maxLen}`);
    }
    if (meta.regex !== undefined && !meta.regex.test(input)) {
      throw new SchemaError("string", [], `does not match ${meta.regex}`);
    }
    return input;
  });
  const b: StringBuilder = {
    ...node,
    ...commonChain<string, StringBuilder>(stringBuilder, meta),
    optional: () => stringBuilder({ ...meta, optional: true }),
    identity: () => stringBuilder({ ...meta, identity: true }),
    minLen: (n) => stringBuilder({ ...meta, minLen: n }),
    maxLen: (n) => stringBuilder({ ...meta, maxLen: n }),
    regex: (r) => stringBuilder({ ...meta, regex: r }),
  };
  return Object.freeze(b);
}

function numberBuilder(meta: FieldMeta): NumberBuilder {
  const node = makeNode<number>("number", meta, (input) => {
    const def = applyDefault<number>(input, meta);
    if (def !== PROCEED) return def as number;
    if (typeof input !== "number" || Number.isNaN(input)) {
      throw new SchemaError("number", [], `expected number, got ${typeof input}`);
    }
    if (meta.gte !== undefined && input < meta.gte) {
      throw new SchemaError("number", [], `${input} < min ${meta.gte}`);
    }
    if (meta.lte !== undefined && input > meta.lte) {
      throw new SchemaError("number", [], `${input} > max ${meta.lte}`);
    }
    return input;
  });
  const b: NumberBuilder = {
    ...node,
    ...commonChain<number, NumberBuilder>(numberBuilder, meta),
    optional: () => numberBuilder({ ...meta, optional: true }),
    identity: () => numberBuilder({ ...meta, identity: true }),
    gte: (n) => numberBuilder({ ...meta, gte: n }),
    lte: (n) => numberBuilder({ ...meta, lte: n }),
  };
  return Object.freeze(b);
}

function booleanBuilder(meta: FieldMeta): BooleanBuilder {
  const node = makeNode<boolean>("boolean", meta, (input) => {
    const def = applyDefault<boolean>(input, meta);
    if (def !== PROCEED) return def as boolean;
    if (typeof input !== "boolean") {
      throw new SchemaError("boolean", [], `expected boolean, got ${typeof input}`);
    }
    return input;
  });
  const b: BooleanBuilder = {
    ...node,
    ...commonChain<boolean, BooleanBuilder>(booleanBuilder, meta),
    optional: () => booleanBuilder({ ...meta, optional: true }),
  };
  return Object.freeze(b);
}

function enumBuilder<T extends string>(values: readonly T[], meta: FieldMeta): EnumBuilder<T> {
  const node = makeNode<T>("enum", { ...meta, enumValues: values }, (input) => {
    const def = applyDefault<T>(input, meta);
    if (def !== PROCEED) return def as T;
    if (typeof input !== "string" || !values.includes(input as T)) {
      throw new SchemaError("enum", [], `expected one of ${values.join(", ")}, got ${String(input)}`);
    }
    return input as T;
  });
  const rebuild = (m: FieldMeta) => enumBuilder(values, m);
  const b: EnumBuilder<T> = {
    ...node,
    ...commonChain<T, EnumBuilder<T>>(rebuild, meta),
    optional: () => enumBuilder(values, { ...meta, optional: true }),
  };
  return Object.freeze(b);
}

type InferObject<S extends Record<string, SchemaNode>> = {
  [K in keyof S]: S[K] extends SchemaNode<infer V> ? V : never;
};

function objectBuilder<S extends Record<string, SchemaNode>>(
  shape: S,
  meta: FieldMeta,
): ObjectBuilder<S> {
  const entries = Object.entries(shape);
  const fields: Record<string, FormDescriptor> = {};
  for (const [key, child] of entries) fields[key] = child.describe();
  const frozenFields = Object.freeze(fields);
  const identityField = detectIdentityField(shape);

  const node = makeNode<InferObject<S>>(
    "object",
    meta,
    (input) => {
      // Config semantics: an absent object resolves so its nested defaults
      // fill in. An explicit default wins; an optional absent object stays
      // undefined; a required absent object validates as `{}` (nested
      // required fields then throw, nested defaults apply).
      let value = input;
      if (value === undefined) {
        if (meta.defaultValue !== undefined) return meta.defaultValue as InferObject<S>;
        if (meta.optional === true) return undefined as unknown as InferObject<S>;
        value = {};
      }
      if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new SchemaError("object", [], `expected object, got ${typeof value}`);
      }
      const out: Record<string, unknown> = {};
      const inObj = value as Record<string, unknown>;
      for (const [key, child] of entries) {
        try {
          out[key] = child.validate(inObj[key]);
        } catch (err) {
          if (err instanceof SchemaError) throw err.prependPath(key);
          throw err;
        }
      }
      return out as InferObject<S>;
    },
    () => ({ fields: frozenFields }),
    identityField,
  );

  const rebuild = (m: FieldMeta) => objectBuilder(shape, m);
  const b: ObjectBuilder<S> = {
    ...node,
    ...commonChain<InferObject<S>, ObjectBuilder<S>>(rebuild, meta),
    optional: () => objectBuilder(shape, { ...meta, optional: true }),
  };
  return Object.freeze(b);
}

function listBuilder<T>(item: SchemaNode<T>, meta: FieldMeta): ListBuilder<T> {
  const node = makeNode<readonly T[]>(
    "list",
    meta,
    (input) => {
      const def = applyDefault<readonly T[]>(input, meta);
      if (def !== PROCEED) return def as readonly T[];
      if (!Array.isArray(input)) {
        throw new SchemaError("list", [], `expected array, got ${typeof input}`);
      }
      return input.map((el, i) => {
        try {
          return item.validate(el);
        } catch (err) {
          if (err instanceof SchemaError) throw err.prependPath(i);
          throw err;
        }
      });
    },
    () => {
      const base: Partial<FormDescriptor> = { itemDescriptor: item.describe() };
      if (item.identityField !== null) return { ...base, identityField: item.identityField };
      return base;
    },
  );
  const rebuild = (m: FieldMeta) => listBuilder(item, m);
  const b: ListBuilder<T> = {
    ...node,
    ...commonChain<readonly T[], ListBuilder<T>>(rebuild, meta),
    optional: () => listBuilder(item, { ...meta, optional: true }),
    merge: (strategy) => listBuilder(item, { ...meta, mergeStrategy: strategy }),
    orderable: () => listBuilder(item, { ...meta, orderable: true }),
  };
  return Object.freeze(b);
}

export const c = {
  string: (): StringBuilder => stringBuilder({}),
  number: (): NumberBuilder => numberBuilder({}),
  boolean: (): BooleanBuilder => booleanBuilder({}),
  enum: <T extends string>(values: readonly T[]): EnumBuilder<T> => enumBuilder(values, {}),
  object: <S extends Record<string, SchemaNode>>(shape: S): ObjectBuilder<S> => objectBuilder(shape, {}),
  list: <T>(item: SchemaNode<T>): ListBuilder<T> => listBuilder(item, {}),
};

export type Infer<S extends SchemaNode> = S extends SchemaNode<infer V> ? V : never;

/**
 * Schema combinator DSL — `c.*`.
 *
 * One declaration produces:
 *   1. a static TypeScript type (via the phantom T on SchemaNode)
 *   2. a runtime validator (.validate)
 *   3. a form descriptor (.describe)
 *   4. merger metadata (.meta — identity, floor, default, merge strategy)
 *
 * No codegen. The DSL is the source of truth — see design doc §8.
 *
 * Hand-rolled rather than backed by Zod (DECISIONS.md D-0008): keeps the
 * schema metadata (identity, floor, merge strategy) first-class instead
 * of bolted-on, and avoids a runtime dep until/unless validation
 * complexity demands one.
 *
 * @example
 *   const Gate = c.object({
 *     obl_id:   c.string().identity(),
 *     severity: c.enum(["block", "warn", "off"])
 *                  .default("block")
 *                  .floor(),
 *     citation: c.string().optional(),
 *   });
 *   const Gates = c.list(Gate).merge("keyed");
 */

// ----------------------------------------------------------------------
// Public types
// ----------------------------------------------------------------------

/** The bindingness of a value across overlay layers. */
export type Bindingness = "default" | "preference" | "floor";

/** Merger strategies for lists (design doc §9 runtime model). */
export type ListMergeStrategy = "replace" | "keyed" | "union" | "ops";

/**
 * Per-field metadata read by the merger, the form renderer, and the
 * validator. Carried on every SchemaNode.
 */
export interface FieldMeta {
  readonly label?: string;
  readonly description?: string;
  readonly optional?: boolean;
  readonly defaultValue?: unknown;
  /** Marks this string/number field as the identity within a list-item. */
  readonly identity?: boolean;
  readonly bindingness?: Bindingness;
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

/**
 * The form-renderer's view of a schema node. Produced by .describe().
 * Pure data — `@plugin/ui` consumes this to build the admin form
 * without knowing about the schema combinators.
 *
 * Memoized at builder construction: the same frozen object comes back
 * from every .describe() call on the same node.
 */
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
  /**
   * Bindingness — read by the merger to enforce floor semantics. The
   * admin UI also reads this to display a "floor — cannot be loosened"
   * badge.
   */
  readonly bindingness?: Bindingness;
}

export type SchemaKind =
  | "object"
  | "list"
  | "string"
  | "number"
  | "boolean"
  | "enum";

/**
 * Structured validation error. Carries the path as an array so nested
 * validators can prepend their own segment without string surgery.
 * `.toString()` and `.message` produce the human-readable form once at
 * the outermost catch.
 */
export class SchemaError extends Error {
  readonly path: ReadonlyArray<string | number>;
  readonly reason: string;
  readonly kind: SchemaKind;
  constructor(
    kind: SchemaKind,
    path: ReadonlyArray<string | number>,
    reason: string,
  ) {
    super(formatSchemaError(kind, path, reason));
    this.name = "SchemaError";
    this.kind = kind;
    this.path = path;
    this.reason = reason;
  }

  /** Prepend a path segment (e.g., ".obl_id" or "[3]") and return a new error. */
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

/**
 * The unified schema-node type. Every combinator returns this.
 *
 * The phantom `T` parameter carries the inferred runtime type for the
 * value; .validate returns T; .describe returns a FormDescriptor that
 * describes the same shape.
 */
export interface SchemaNode<T = unknown> {
  readonly kind: SchemaKind;
  readonly meta: FieldMeta;
  /**
   * The identity field name when this node is an object whose child has
   * `.identity()`. Precomputed at builder time to avoid walking the
   * schema on every list.describe() call. `null` if no identity child
   * or not an object.
   */
  readonly identityField: string | null;
  /** Phantom type carrier — never read at runtime. */
  readonly _phantom?: T;

  validate(input: unknown): T;
  describe(): FormDescriptor;
}

// ----------------------------------------------------------------------
// Internal: chainable builder type hierarchy
// ----------------------------------------------------------------------

/** Methods shared by every builder. Concrete builders extend this. */
interface CommonBuilder<T, B> extends SchemaNode<T> {
  label(s: string): B;
  description(s: string): B;
  widget(name: string): B;
  default(v: T): B;
  floor(): B;
  preference(): B;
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

interface EnumBuilder<T extends string>
  extends CommonBuilder<T, EnumBuilder<T>> {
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

// ----------------------------------------------------------------------
// Internal helpers
// ----------------------------------------------------------------------

/**
 * Build the methods common to every builder. The `rebuild` closure
 * returns a fresh builder of the same concrete type with merged meta —
 * passed in by each combinator so the return type narrows correctly.
 */
function commonChain<T, B>(
  rebuild: (meta: FieldMeta) => B,
  meta: FieldMeta,
): CommonBuilder<T, B>["label"] extends infer _L
  ? Omit<CommonBuilder<T, B>, keyof SchemaNode>
  : never {
  return {
    label: (s: string) => rebuild({ ...meta, label: s }),
    description: (s: string) => rebuild({ ...meta, description: s }),
    widget: (name: string) => rebuild({ ...meta, widget: name }),
    default: (v: T) => rebuild({ ...meta, defaultValue: v }),
    floor: () => rebuild({ ...meta, bindingness: "floor" }),
    preference: () => rebuild({ ...meta, bindingness: "preference" }),
  };
}

/**
 * If the input is undefined and the field is optional, return the
 * default if set, otherwise undefined. Otherwise return null to signal
 * "validator should proceed."
 *
 * The historical "default-zero per kind" return (`""`, `0`, `false`,
 * `{}`, `[]`, `values[0]`) was a footgun: a field marked `optional()`
 * without `default()` got a silently-substituted typed zero, which
 * masked "user forgot to provide a value." We now return undefined
 * in that case; the merger / validator chain decides what to do.
 */
function applyOptionalDefault<T>(input: unknown, meta: FieldMeta): T | undefined | typeof PROCEED {
  if (input === undefined && meta.optional === true) {
    return meta.defaultValue as T | undefined;
  }
  return PROCEED;
}
const PROCEED = Symbol("proceed");

/**
 * Find the identity field name from an object schema's shape, by
 * walking children's meta. Returns null for non-object schemas or
 * objects without an identity child.
 */
function detectIdentityField(
  shape: Record<string, SchemaNode> | undefined,
): string | null {
  if (shape === undefined) return null;
  for (const [name, child] of Object.entries(shape)) {
    if (child.meta.identity === true) return name;
  }
  return null;
}

/**
 * Build a SchemaNode with frozen meta and a MEMOIZED FormDescriptor.
 * The descriptor is computed once at construction; every .describe()
 * call returns the same frozen reference. Critical for form-renderer
 * performance — see DECISIONS.md D-0011.
 */
function makeNode<T>(
  kind: SchemaKind,
  meta: FieldMeta,
  validate: (input: unknown) => T,
  describeExtra: () => Partial<FormDescriptor> = () => ({}),
  identityField: string | null = null,
): SchemaNode<T> {
  // Compute the descriptor once, freeze it, return the same reference
  // from every .describe() call.
  const cachedDescriptor: FormDescriptor = Object.freeze({
    kind,
    ...(meta.label !== undefined && { label: meta.label }),
    ...(meta.description !== undefined && { description: meta.description }),
    ...(meta.optional !== undefined && { optional: meta.optional }),
    ...(meta.defaultValue !== undefined && {
      defaultValue: meta.defaultValue,
    }),
    ...(meta.widget !== undefined && { widget: meta.widget }),
    ...(meta.identity !== undefined && { identity: meta.identity }),
    ...(meta.minLen !== undefined && { minLen: meta.minLen }),
    ...(meta.maxLen !== undefined && { maxLen: meta.maxLen }),
    ...(meta.regex !== undefined && { regex: meta.regex.source }),
    ...(meta.gte !== undefined && { gte: meta.gte }),
    ...(meta.lte !== undefined && { lte: meta.lte }),
    ...(meta.enumValues !== undefined && { enumValues: meta.enumValues }),
    ...(meta.mergeStrategy !== undefined && {
      mergeStrategy: meta.mergeStrategy,
    }),
    ...(meta.orderable !== undefined && { orderable: meta.orderable }),
    ...(meta.bindingness !== undefined && { bindingness: meta.bindingness }),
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

// ----------------------------------------------------------------------
// String
// ----------------------------------------------------------------------

function stringBuilder(meta: FieldMeta): StringBuilder {
  const node = makeNode<string>("string", meta, (input) => {
    const def = applyOptionalDefault<string>(input, meta);
    if (def !== PROCEED) return def as string;
    if (typeof input !== "string") {
      throw new SchemaError("string", [], `expected string, got ${typeof input}`);
    }
    if (meta.minLen !== undefined && input.length < meta.minLen) {
      throw new SchemaError(
        "string",
        [],
        `length ${input.length} < min ${meta.minLen}`,
      );
    }
    if (meta.maxLen !== undefined && input.length > meta.maxLen) {
      throw new SchemaError(
        "string",
        [],
        `length ${input.length} > max ${meta.maxLen}`,
      );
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

// ----------------------------------------------------------------------
// Number
// ----------------------------------------------------------------------

function numberBuilder(meta: FieldMeta): NumberBuilder {
  const node = makeNode<number>("number", meta, (input) => {
    const def = applyOptionalDefault<number>(input, meta);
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

// ----------------------------------------------------------------------
// Boolean
// ----------------------------------------------------------------------

function booleanBuilder(meta: FieldMeta): BooleanBuilder {
  const node = makeNode<boolean>("boolean", meta, (input) => {
    const def = applyOptionalDefault<boolean>(input, meta);
    if (def !== PROCEED) return def as boolean;
    if (typeof input !== "boolean") {
      throw new SchemaError(
        "boolean",
        [],
        `expected boolean, got ${typeof input}`,
      );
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

// ----------------------------------------------------------------------
// Enum
// ----------------------------------------------------------------------

function enumBuilder<T extends string>(
  values: readonly T[],
  meta: FieldMeta,
): EnumBuilder<T> {
  const node = makeNode<T>(
    "enum",
    { ...meta, enumValues: values },
    (input) => {
      const def = applyOptionalDefault<T>(input, meta);
      if (def !== PROCEED) return def as T;
      if (typeof input !== "string" || !values.includes(input as T)) {
        throw new SchemaError(
          "enum",
          [],
          `expected one of ${values.join(", ")}, got ${String(input)}`,
        );
      }
      return input as T;
    },
  );
  const rebuild = (m: FieldMeta) => enumBuilder(values, m);
  const b: EnumBuilder<T> = {
    ...node,
    ...commonChain<T, EnumBuilder<T>>(rebuild, meta),
    optional: () => enumBuilder(values, { ...meta, optional: true }),
  };
  return Object.freeze(b);
}

// ----------------------------------------------------------------------
// Object
// ----------------------------------------------------------------------

type InferObject<S extends Record<string, SchemaNode>> = {
  [K in keyof S]: S[K] extends SchemaNode<infer V> ? V : never;
};

function objectBuilder<S extends Record<string, SchemaNode>>(
  shape: S,
  meta: FieldMeta,
): ObjectBuilder<S> {
  // Precompute the field entries once at builder time — avoids per-validate
  // Object.entries allocation.
  const entries = Object.entries(shape);
  const fields: Record<string, FormDescriptor> = {};
  for (const [key, child] of entries) {
    fields[key] = child.describe();
  }
  const frozenFields = Object.freeze(fields);

  // Identity comes from a child with .identity().
  const identityField = detectIdentityField(shape);

  const node = makeNode<InferObject<S>>(
    "object",
    meta,
    (input) => {
      const def = applyOptionalDefault<InferObject<S>>(input, meta);
      if (def !== PROCEED) return def as InferObject<S>;
      if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new SchemaError(
          "object",
          [],
          `expected object, got ${typeof input}`,
        );
      }
      const out: Record<string, unknown> = {};
      const inObj = input as Record<string, unknown>;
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

// ----------------------------------------------------------------------
// List
// ----------------------------------------------------------------------

function listBuilder<T>(item: SchemaNode<T>, meta: FieldMeta): ListBuilder<T> {
  const node = makeNode<readonly T[]>(
    "list",
    meta,
    (input) => {
      const def = applyOptionalDefault<readonly T[]>(input, meta);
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
      // Identity field is precomputed on the item node; no extra walk here.
      const base: Partial<FormDescriptor> = {
        itemDescriptor: item.describe(),
      };
      if (item.identityField !== null) {
        return { ...base, identityField: item.identityField };
      }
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

// ----------------------------------------------------------------------
// Public `c` namespace
// ----------------------------------------------------------------------

export const c = {
  string: (): StringBuilder => stringBuilder({}),
  number: (): NumberBuilder => numberBuilder({}),
  boolean: (): BooleanBuilder => booleanBuilder({}),
  enum: <T extends string>(values: readonly T[]): EnumBuilder<T> =>
    enumBuilder(values, {}),
  object: <S extends Record<string, SchemaNode>>(shape: S): ObjectBuilder<S> =>
    objectBuilder(shape, {}),
  list: <T>(item: SchemaNode<T>): ListBuilder<T> => listBuilder(item, {}),
};

/**
 * Infer the static TypeScript type from a SchemaNode at type level.
 *
 * @example
 *   const Gate = c.object({ obl_id: c.string() });
 *   type Gate = Infer<typeof Gate>;  // { obl_id: string }
 */
export type Infer<S extends SchemaNode> = S extends SchemaNode<infer V>
  ? V
  : never;

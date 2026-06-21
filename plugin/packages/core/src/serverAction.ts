/**
 * Server actions — typed, named functions a plugin contributes that
 * the host wires into Next's server-action pipeline (or any other
 * RPC surface).
 *
 * Per design doc Section 1: serverActions are the "POST verbs" the
 * admin UI invokes (e.g. "recordAck", "applyOps"). The plugin
 * declares them; the host owns:
 *   - namespacing (every action is invoked as `${pluginId}.${name}`)
 *   - validation (input schema runs before the handler fires)
 *   - audit (the auditor wraps every call — Phase 7.4)
 *   - cross-plugin dep resolution (`deps` declares what the action
 *     needs from sibling plugins; the host's ApiRegistry resolves
 *     them per call; D-0027)
 *
 * Phase 7.1 lands the contract + registry + the host-side invoker.
 * Wiring to actual Next `"use server"` functions stays a thin shim
 * in apps/host: an action gets one server-action wrapper that calls
 * `host.runServerAction(qualifiedName, input)`.
 */
import type { PolicyRef, TargetShape } from "./accessControl.js";
import type {
  ActionRef,
  ApiRef,
  PluginAuditorContext,
  PluginCrossActionContext,
  PluginRealtimeContext,
  PluginStateMachineContext,
  ServerActionApiContext,
} from "./types.js";

/**
 * Map a declared deps shape `{ k: ApiRef<T> }` to the resolved shape
 * `{ k: T }` the handler sees. The host resolves each ref through
 * its ApiRegistry before calling the handler.
 */
export type ResolvedDeps<
  D extends Record<string, ApiRef<unknown>>,
> = {
  [K in keyof D]: D[K] extends ApiRef<infer T> ? T : never;
};

/**
 * Context handed to a server action's handler. A subset of the
 * PluginContext intentionally — server actions run per-request,
 * outside the activate() lifecycle, and shouldn't be re-registering
 * ApiRefs etc. Handlers DO get plugin-scoped services that make
 * sense per-request:
 *   - auditor (for emitting events on success/fail)
 *   - deps (sibling-plugin ApiRefs resolved by the host)
 *
 * The `D` parameter defaults to an empty deps bag for actions that
 * declared none.
 */
export interface ServerActionContext<
  D extends Record<string, unknown> = Record<string, never>,
> {
  /** Stable plugin id this action belongs to. */
  readonly pluginId: string;
  /** Who initiated this call. Free-form string — auth integration in Phase 7.4. */
  readonly actor: string;
  /** Stable per-call id for tracing / audit correlation. */
  readonly callId: string;
  /** Plugin-scoped auditor. Emit typed events declared in contributes.auditEmitters. */
  readonly auditor: PluginAuditorContext;
  /**
   * Resolved sibling-plugin ApiRefs declared in the action's `deps`.
   * The host walks each declared ref through its ApiRegistry at
   * invocation time and folds them into this bag. Actions that
   * declared no deps see an empty object.
   */
  readonly deps: D;
  /**
   * Host's state-machine surface. Plugins owning xstate machines
   * call createOrRestore / sendAndPersist here; the host's
   * StateMachineRegistry implements the contract.
   */
  readonly stateMachines: PluginStateMachineContext;
  /**
   * Plugin-scoped realtime publisher. The host enforces topic
   * existence at publish time (the plugin must have declared the
   * topic in contributes.realtime).
   */
  readonly realtime: PluginRealtimeContext;
  /**
   * Cross-plugin server-action invocation surface. Used for
   * in-process bridges (e.g. meetings → messages.ingestEvent) so the
   * coupling between plugins is one explicit call site rather than a
   * module-level closure.
   */
  readonly actions: PluginCrossActionContext;
  /**
   * Per-call api accessor. The narrow case this exists for: handlers
   * resolving impls that are OPTIONAL across plugin sets (refs in
   * `optionalConsumes:[]`, which cannot appear in `action.deps`).
   * For required deps, prefer declaring them in `action.deps` so
   * the registry resolves them up-front and hands them in via
   * `ctx.deps.<key>`.
   *
   * Reads are guarded by the plugin's declarations:
   *   - `get(ref)` requires the ref in `consumes:[]`.
   *   - `getOptional(ref)` requires the ref in `consumes:[]` or
   *     `optionalConsumes:[]`.
   *
   * Refused inside `normalize` (which must be a pure projection).
   */
  readonly api: ServerActionApiContext;
}


/**
 * A typed server action contributed by a plugin. The handler is
 * pure with respect to PluginContext — it does NOT close over
 * activate's `ctx`. Cross-call state lives in plugin-scoped services
 * (config, db, etc.) the host injects elsewhere; cross-plugin handles
 * arrive via `ctx.deps` after the host resolves `deps:` at boot.
 *
 * `validateInput` runs before `handler` fires. If validation throws,
 * the host returns a typed error to the caller without invoking the
 * handler.
 *
 * The stored shape is type-erased on the deps dimension (the registry
 * stores any deps shape uniformly); plugin-author ergonomics come
 * from `defineServerAction`, which preserves the literal `deps`
 * type so `ctx.deps.<key>` is correctly typed inside the handler.
 */
export interface ServerAction<I = unknown, O = unknown> {
  /** Local name — qualified by the host as `${pluginId}.${name}`. */
  readonly name: string;
  /**
   * Optional typed handle to this action. When declared, client
   * components resolve a typed callable via `useServerAction(ref)`
   * — no string ids on the client. The registry validates at
   * registration that `ref.id === ${pluginId}.${name}` so the ref
   * and the registry agree on the wire identifier.
   */
  readonly ref?: ActionRef<I, O>;
  /**
   * Sibling-plugin ApiRefs this action consumes at call time. The
   * host resolves each ref through its ApiRegistry before invoking
   * the handler; the resolved bag arrives as `ctx.deps`.
   *
   * Refs declared here must also appear in the plugin's manifest
   * `consumes:[]` — activate-time validation surfaces a missing
   * declaration before any action fires.
   */
  readonly deps?: Record<string, ApiRef<unknown>>;
  /**
   * Access-control posture. Either a string id matching a contributed
   * `PolicyDef.id` (the registry looks up + evaluates the named
   * policy at call time) or an explicit `{ kind: "open", reason }`
   * for actions that are intentionally unprotected.
   *
   * TS-required (D-0048). The framework refuses a `defineServerAction`
   * call that doesn't declare its access posture — silent omission
   * is the failure mode this rule prevents.
   */
  readonly policy: PolicyRef;
  /**
   * Static shape of the target bag the policy expression references
   * via `$target.<field>`. The boot validator cross-checks every
   * expression against this map; an unknown path halts startup.
   *
   * For actions whose input already carries the canonical resource
   * ids, `targetShape` matches the input's id fields. For actions
   * whose input carries a child id (`pwnId`) but the policy needs
   * the parent (`meetingId`), declare both in `targetShape` and
   * resolve via `normalize`.
   */
  readonly targetShape: TargetShape;
  /**
   * Optional resolver from `(input, ctx)` → target bag. Runs after
   * `validateInput` and before policy evaluation; lets actions
   * project parent ids from child inputs (e.g. `pwnId → meetingId`)
   * before the policy sees `$target`. When omitted, the action's
   * input itself is the target bag (it must structurally satisfy
   * `targetShape`).
   */
  normalize?(
    input: I,
    ctx: ServerActionContext<Record<string, unknown>>,
  ): Promise<Readonly<Record<string, unknown>>>;
  /**
   * Per-call input validator. Returns the typed input or throws.
   * Method syntax (not arrow-property) so TS treats the parameter
   * variance as bivariant — required for `ServerAction<I, O>` to
   * assign into `Record<string, ServerAction<unknown, unknown>>` at
   * the host's contribution registry.
   */
  validateInput(raw: unknown): I;
  /** The actual work. Pure handler — no closure over activate(). */
  handler(
    input: I,
    ctx: ServerActionContext<Record<string, unknown>>,
  ): Promise<O>;
}

/**
 * Type-erased server action used by the host's collection types
 * (PluginContributes.serverActions, ServerActionRegistry). Plugin
 * authors keep the strongly-typed `ServerAction<I, O>` on their
 * action values; the registry stores them under this widened shape
 * because each entry has different I/O parameters.
 *
 * The `unknown` parameters here let TS accept any concrete
 * `ServerAction<I, O>` at assignment without losing safety — the
 * narrow types still hold INSIDE the handler body.
 */
export type AnyServerAction = ServerAction<unknown, unknown>;

/**
 * Convenience factory — equivalent to typing `satisfies ServerAction<I, O>`
 * but with full inference on declared deps. The generic `D` captures
 * the literal `deps` shape (via the `const` modifier) so the handler
 * receives a typed `ctx.deps` whose keys correspond 1:1 with the
 * declaration.
 *
 * Returns the type-erased `ServerAction<I, O>` for storage in the
 * registry; the structural assignment is safe because
 * `ResolvedDeps<D>` is a subtype of `Record<string, unknown>`.
 */
export function defineServerAction<
  I,
  O,
  const D extends Record<string, ApiRef<unknown>> = Record<string, never>,
>(
  spec: {
    readonly name: string;
    readonly ref?: ActionRef<I, O>;
    readonly deps?: D;
    readonly policy: PolicyRef;
    readonly targetShape: TargetShape;
    normalize?(
      input: I,
      ctx: ServerActionContext<ResolvedDeps<D>>,
    ): Promise<Readonly<Record<string, unknown>>>;
    validateInput(raw: unknown): I;
    handler(
      input: I,
      ctx: ServerActionContext<ResolvedDeps<D>>,
    ): Promise<O>;
  },
): ServerAction<I, O> {
  // External review #3 P1: previously returned the spec unchanged,
  // leaving action.policy / action.targetShape / action.name
  // mutable from any caller that held the spec reference. Deep-
  // freeze the JSON-shaped contract fields (policy, targetShape)
  // and shallow-freeze the spec itself; functions (validateInput,
  // handler, normalize) are reference-only and inherently
  // unmutatable in the freeze sense.
  if (
    spec.policy !== null &&
    typeof spec.policy === "object" &&
    !Object.isFrozen(spec.policy)
  ) {
    deepFreezePolicyOrTarget(spec.policy);
  }
  if (
    spec.targetShape !== null &&
    typeof spec.targetShape === "object" &&
    !Object.isFrozen(spec.targetShape)
  ) {
    deepFreezePolicyOrTarget(spec.targetShape);
  }
  // Iter 46 adversarial-review finding: deps is a plain Record<string,
  // ApiRef> the registry walks at every call via Object.entries(deps).
  // The previous freeze covered policy + targetShape + the spec
  // container, but NOT the deps record itself. A caller holding a
  // ServerAction reference could `action.deps.newKey = stolenRef`
  // after registration; the per-call resolveDeps would honor the
  // injected key without re-running the registration-time consumes
  // check, handing the handler a ref it never declared. Deep-freeze
  // closes that gap. ApiRef values inside are typically frozen tokens
  // already; if not, deepFreezePolicyOrTarget freezes the plain-Object
  // ones and skips class instances (its standard heuristic).
  if (
    spec.deps !== undefined &&
    spec.deps !== null &&
    typeof spec.deps === "object" &&
    !Object.isFrozen(spec.deps)
  ) {
    deepFreezePolicyOrTarget(spec.deps);
  }
  Object.freeze(spec);
  return spec as unknown as ServerAction<I, O>;
}

/**
 * Recurse-freeze a JSON-shaped value. Bails on non-plain objects
 * so functions, framework instances, etc. are left alone.
 * Internal to serverAction.ts so the freeze-helper surface in
 * definePlugin.ts and here stay independently auditable.
 */
function deepFreezePolicyOrTarget(value: unknown): void {
  if (value === null || typeof value !== "object") return;
  if (Object.isFrozen(value)) return;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== Array.prototype && proto !== null) {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) deepFreezePolicyOrTarget(item);
  } else {
    for (const key of Object.keys(value)) {
      deepFreezePolicyOrTarget((value as Record<string, unknown>)[key]);
    }
  }
  Object.freeze(value);
}

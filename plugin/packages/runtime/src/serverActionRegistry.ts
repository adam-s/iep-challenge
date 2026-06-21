/**
 * ServerActionRegistry — runtime home for typed server actions
 * contributed by plugins. The host populates it at boot from each
 * plugin's `contributes.serverActions` map; the admin UI invokes
 * actions through a Next server-action shim that calls
 * `host.runServerAction(qualifiedName, rawInput, { actor })`.
 *
 * Per design doc §7: actions are namespaced as `${pluginId}.${name}`.
 * Collisions across plugins fail manifest validation; collisions
 * within one plugin are a TS-level Record key collapse.
 *
 * Per D-0027 (declared deps + host services on ctx): each action
 * may declare `deps: { k: ApiRef }` — the registry validates at
 * registration that every dep ref is also in the plugin's manifest
 * `consumes:[]`, and resolves the refs through the host's
 * `ApiRegistry` at invocation time, folding the resolved bag into
 * `ctx.deps`. Actions that declared no deps see `ctx.deps = {}`.
 * The registry also folds the host's stateMachines, realtime, and
 * cross-action surfaces into ctx so plugins never reach for a
 * module-level capture to access host services.
 */
import {
  type AccessControlApi,
  type AccessPrincipal,
  type ApiRef,
  type ApiRegistry,
  type AuditEvent,
  type PluginAuditorContext,
  type PluginCrossActionContext,
  type PluginRealtimeContext,
  type PluginStateMachineContext,
  type ServerAction,
  type ServerActionApiContext,
  type ServerActionContext,
} from "@plugin/core";
import type { Auditor } from "./auditor.js";

/**
 * The set of poison-pill stubs handed to `normalize` so misuse
 * surfaces as a loud error rather than a silent quirk. `normalize`
 * is meant for input-shape projection (lookup a parent id, etc.);
 * fanning out into cross-plugin actions, state machines, or realtime
 * publishing during normalize is a category error.
 */
function makeNormalizeCtx(
  entry: ServerActionEntry,
  callActor: string,
  callId: string,
  deps: Record<string, unknown>,
): ServerActionContext<Record<string, unknown>> {
  const refuse = (surface: string): never => {
    throw new Error(
      `normalize stage of "${entry.qualifiedName}" cannot use ctx.${surface} — ` +
        `normalize runs before the handler, before policy evaluation, and ` +
        `must be a pure projection of input + deps into the target bag`,
    );
  };
  // Every side-effect surface refuses. Reads (pluginId, actor,
  // callId, deps) stay available so normalize can build the target
  // bag from declared deps + the call's identity.
  //
  // ctx.auditor is also refused (closing the orphan-row hazard
  // surfaced by the H.1 hardening loop, rotation 6): a normalize
  // that wrote a begin record but failed to write a paired
  // success/fail would leak orphan rows into the audit log. If
  // normalize needs to attest its outcome, throw — the registry
  // catches it and the denial path emits a single
  // access_control.denied row with the thrown message.
  return {
    pluginId: entry.pluginId,
    actor: callActor,
    callId,
    auditor: {
      createEvent: () => refuse("auditor.createEvent"),
    },
    deps,
    stateMachines: {
      createOrRestore: () => refuse("stateMachines.createOrRestore"),
      sendAndPersist: () => refuse("stateMachines.sendAndPersist"),
    },
    realtime: {
      publish: () => refuse("realtime.publish"),
    },
    actions: {
      run: async () => refuse("actions.run"),
    },
    api: {
      get: () => refuse("api.get"),
      getOptional: () => refuse("api.getOptional"),
    },
  };
}

/** No-op auditor used when the registry is constructed without one (tests). */
const noopAuditor: PluginAuditorContext = Object.freeze({
  createEvent(): AuditEvent {
    const ok = Promise.resolve();
    return {
      success: () => ok,
      fail: () => ok,
    };
  },
});

/** Default state-machines context — throws if any method is called. Used
 * when the registry is constructed without one (tests of the registry
 * itself). Plugins that declare and call into state machines need a
 * real one passed at construction. */
const noopStateMachines: PluginStateMachineContext = Object.freeze({
  async createOrRestore(): Promise<never> {
    throw new Error(
      "ServerActionRegistry: ctx.stateMachines is not wired — construct the registry with options.stateMachines to enable plugin state-machine access",
    );
  },
  async sendAndPersist(): Promise<never> {
    throw new Error(
      "ServerActionRegistry: ctx.stateMachines is not wired — construct the registry with options.stateMachines to enable plugin state-machine access",
    );
  },
});

/** Default realtime context — throws on publish. */
const noopRealtime: PluginRealtimeContext = Object.freeze({
  publish(): never {
    throw new Error(
      "ServerActionRegistry: ctx.realtime is not wired — construct the registry with options.realtime to enable plugin realtime publishing",
    );
  },
});

const EMPTY_DEPS: Readonly<Record<string, unknown>> = Object.freeze({});

export interface ServerActionEntry {
  readonly pluginId: string;
  readonly localName: string;
  readonly qualifiedName: string;
  readonly action: ServerAction<unknown, unknown>;
  /**
   * Ids the plugin declared in `consumes:[]`. Used at call time
   * to guard `ctx.api.get(ref)` — handlers may only resolve refs
   * the manifest declared. Undefined means the registry was
   * constructed without consumes info (ad-hoc tests); in that
   * mode the guard is skipped.
   */
  readonly consumedIds?: ReadonlySet<string>;
  /** Ids the plugin declared in `optionalConsumes:[]`. */
  readonly optionalConsumedIds?: ReadonlySet<string>;
}

export type ServerActionInvocationResult<O = unknown> =
  | { readonly ok: true; readonly value: O }
  | { readonly ok: false; readonly error: string };

export interface RunServerActionOptions {
  readonly actor: string;
  /** Stable correlation id; auto-generated when omitted. */
  readonly callId?: string;
  /**
   * Acting principal for the access-control policy stage. When
   * provided, used directly; when omitted, the registry's
   * `principalResolver` resolves it; when neither, named policies
   * fail closed.
   *
   * `actor` (the free-form attribution string written to audit) is
   * separate from `principal` (the typed input the policy DSL
   * evaluates against). Tests and explicit cross-plugin bridges may
   * want them to differ — e.g. an audit row attributed to a bridge
   * actor while the policy reads the originating user.
   */
  readonly principal?: AccessPrincipal;
}

/**
 * Resolves the acting principal for a `run` call. Returns
 * `undefined` when no persona is bound (anonymous / system calls).
 * The registry refuses to invoke an action whose policy is a
 * named policy (not `{ kind: "open" }`) without a principal.
 *
 * In production this calls the host's `identityApiRef.getActivePersona()`;
 * in tests a stub returns a fixed persona.
 */
export type PrincipalResolver = () => Promise<AccessPrincipal | undefined>;

export interface ServerActionRegistryOptions {
  readonly auditor?: Auditor;
  readonly apiRegistry?: ApiRegistry;
  /** Host's state-machine surface — exposed on ctx.stateMachines. */
  readonly stateMachines?: PluginStateMachineContext;
  /** Host's realtime publisher — exposed on ctx.realtime. */
  readonly realtime?: PluginRealtimeContext;
  /**
   * Host's access-control surface (Tranche H.1). When provided,
   * every action's declared policy runs before the handler; denial
   * short-circuits with `{ ok: false, error: "policy: ..." }` and
   * writes a `access_control.denied` audit row. When omitted (tests
   * that don't exercise access control), every action behaves as
   * if `policy: { kind: "open", reason: "(no access control)" }`.
   */
  readonly accessControl?: AccessControlApi;
  /**
   * Resolves the acting principal for the current request. When
   * omitted, named-policy actions deny with an explicit reason; the
   * test harness either supplies a stub or relies on the `actor`
   * string the caller passed via `RunServerActionOptions`.
   */
  readonly principalResolver?: PrincipalResolver;
}

export class ServerActionRegistry {
  readonly #actions = new Map<string, ServerActionEntry>();
  readonly #auditor: Auditor | undefined;
  readonly #apiRegistry: ApiRegistry | undefined;
  readonly #stateMachines: PluginStateMachineContext;
  readonly #realtime: PluginRealtimeContext;
  readonly #accessControl: AccessControlApi | undefined;
  readonly #principalResolver: PrincipalResolver | undefined;

  constructor(options: ServerActionRegistryOptions = {}) {
    this.#auditor = options.auditor;
    this.#apiRegistry = options.apiRegistry;
    this.#stateMachines = options.stateMachines ?? noopStateMachines;
    this.#realtime = options.realtime ?? noopRealtime;
    this.#accessControl = options.accessControl;
    this.#principalResolver = options.principalResolver;
  }

  /**
   * Register a plugin's action.
   *
   * `consumedIds` is the set of `consumes[].id` from the plugin's
   * manifest. The registry uses it to validate that every ref in
   * `action.deps` was declared. Omitting `consumedIds` is allowed
   * (tests, ad-hoc registrations) and skips the check.
   */
  register(
    pluginId: string,
    action: ServerAction<unknown, unknown>,
    consumedIds?: ReadonlySet<string>,
    optionalConsumedIds?: ReadonlySet<string>,
  ): void {
    const qualifiedName = `${pluginId}.${action.name}`;
    if (this.#actions.has(qualifiedName)) {
      throw new Error(
        `ServerActionRegistry: duplicate action "${qualifiedName}" — within a plugin every local name must be unique`,
      );
    }
    if (action.deps !== undefined && consumedIds !== undefined) {
      for (const [depKey, ref] of Object.entries(action.deps)) {
        if (!consumedIds.has(ref.id)) {
          // Iter 44: if the author put the ref in optionalConsumes,
          // they meant "may be absent" — but action.deps is the
          // required-impl seam (ctx.deps.X is resolved via
          // apiRegistry.get which throws on miss). The two surfaces
          // have different presence contracts. Surface the specific
          // remediation rather than the generic "not in consumes."
          if (optionalConsumedIds !== undefined && optionalConsumedIds.has(ref.id)) {
            throw new Error(
              `ServerActionRegistry: action "${qualifiedName}" declares dep ` +
                `"${depKey}" → ApiRef "${ref.id}" but that ref is in the ` +
                `plugin's optionalConsumes:[], not consumes:[]. ` +
                `action.deps requires the provider to be present (resolved ` +
                `at call time via ctx.deps.${depKey}, which throws on miss). ` +
                `Either move the ref to consumes:[] (provider becomes ` +
                `required) OR remove it from deps and call ` +
                `ctx.api.getOptional(${depKey}Ref) inside the handler ` +
                `(provider stays optional, handler decides what to do when ` +
                `absent).`,
            );
          }
          throw new Error(
            `ServerActionRegistry: action "${qualifiedName}" declares dep "${depKey}" → ApiRef "${ref.id}" but the plugin's manifest does not list that ref in consumes:[]`,
          );
        }
      }
    }
    if (action.ref !== undefined && action.ref.id !== qualifiedName) {
      throw new Error(
        `ServerActionRegistry: action "${qualifiedName}" declares ref id "${action.ref.id}" — refs must match the qualified name "${qualifiedName}" so client invocations resolve to the same action`,
      );
    }
    this.#actions.set(qualifiedName, {
      pluginId,
      localName: action.name,
      qualifiedName,
      action,
      ...(consumedIds !== undefined ? { consumedIds } : {}),
      ...(optionalConsumedIds !== undefined ? { optionalConsumedIds } : {}),
    });
  }

  has(qualifiedName: string): boolean {
    return this.#actions.has(qualifiedName);
  }

  get(qualifiedName: string): ServerActionEntry | undefined {
    return this.#actions.get(qualifiedName);
  }

  list(): readonly ServerActionEntry[] {
    return [...this.#actions.values()];
  }

  ids(): readonly string[] {
    return [...this.#actions.keys()];
  }

  async run<O = unknown>(
    qualifiedName: string,
    rawInput: unknown,
    options: RunServerActionOptions,
  ): Promise<ServerActionInvocationResult<O>> {
    const entry = this.#actions.get(qualifiedName);
    if (entry === undefined) {
      return {
        ok: false,
        error: `unknown server action "${qualifiedName}" — known: ${this.ids().join(", ") || "(none)"}`,
      };
    }
    let input: unknown;
    try {
      input = entry.action.validateInput(rawInput);
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? `${qualifiedName}: input validation failed: ${err.message}`
            : `${qualifiedName}: input validation failed: ${String(err)}`,
      };
    }
    let deps: Record<string, unknown>;
    try {
      deps = this.#resolveDeps(qualifiedName, entry.action.deps);
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? `${qualifiedName}: ${err.message}`
            : `${qualifiedName}: ${String(err)}`,
      };
    }
    // Stable per-call id used both as ctx.callId (handlers can read
    // it for tracing) and as the chain's correlation id propagated
    // through ctx.actions.run to every downstream call. A whole
    // meetings.adjourn → messages.ingestEvent cascade shares one
    // callId so audit projections can query the fanout as one trace.
    const callActor = options.actor;
    const callId = options.callId ?? crypto.randomUUID();

    // ── Access control (Tranche H.1, D-0048) ─────────────────────────
    // Normalize the input into the target bag the policy can see, then
    // resolve the acting principal, then evaluate the policy. Denial
    // short-circuits BEFORE deps/handler run and writes a single
    // access_control.denied audit row. Open policies skip evaluation
    // but the chosen "open" posture is captured in normal handler
    // success/fail audit rows via meta.policyMode.
    const accessDecision = await this.#evaluatePolicy(
      entry,
      input,
      deps,
      callActor,
      callId,
      options.principal,
    );
    if (accessDecision.kind === "deny") {
      return {
        ok: false,
        error: `policy: ${accessDecision.reason}`,
      };
    }
    // Per-call auditor: when the action handler calls
    // ctx.auditor.createEvent(...) we transparently fold the caller's
    // actor + the chain's correlationId + the policy posture into the
    // event meta. Every action's success/fail audit row now records
    // WHY it was allowed (open + reason, or named + policyId) — so the
    // question "which open-policy actions ran today?" becomes a query.
    const pluginAuditor =
      this.#auditor !== undefined
        ? this.#auditor.forPlugin(entry.pluginId)
        : noopAuditor;
    const policyMeta: Readonly<Record<string, unknown>> = {
      policyMode: accessDecision.policyMode,
      ...(accessDecision.policyId !== undefined
        ? { policyId: accessDecision.policyId }
        : {}),
      ...(accessDecision.policyReason !== undefined
        ? { policyReason: accessDecision.policyReason }
        : {}),
    };
    // Framework-stamped keys are spread LAST so handler-supplied
    // meta CANNOT override them — a handler that says
    // `ctx.auditor.createEvent({ meta: { actor: "alice" } })`
    // can't rename the audit attribution. The reserved keys are
    // actor, correlationId, and every key in policyMeta.
    const auditorWithActor: PluginAuditorContext = Object.freeze({
      createEvent(
        args: Parameters<PluginAuditorContext["createEvent"]>[0],
      ) {
        return pluginAuditor.createEvent({
          ...args,
          meta: {
            ...(args.meta ?? {}),
            actor: callActor,
            correlationId: callId,
            ...policyMeta,
          },
        });
      },
    });
    // ctx.actions.run propagates this call's actor + correlation id
    // by default so the chain's audit trail attributes to the
    // originating user and the whole cascade carries one chain id.
    // Callers can override the actor for an explicit bridge actor
    // (e.g. "meetings-bridge" for cross-plugin event fanout); the
    // correlation id is non-overridable here — start a new chain via
    // the registry directly when a fresh correlation is genuinely
    // wanted.
    // Child calls inherit the parent's principal by default — a
    // cross-plugin chain is one persona doing several things, so the
    // policy stage of each child evaluates against the same principal.
    // Bridge actors that act as a different persona (e.g. a system
    // ingestion role) should fire from outside the registry-as-handler
    // path (e.g. via host.serverActionRegistry.run with explicit
    // principal).
    const inheritedPrincipal = options.principal;
    const crossActions: PluginCrossActionContext = {
      run: <TOut = unknown>(
        target: string,
        targetInput: unknown,
        opts?: { readonly actor?: string },
      ) =>
        this.run<TOut>(target, targetInput, {
          actor: opts?.actor ?? callActor,
          callId,
          ...(inheritedPrincipal !== undefined
            ? { principal: inheritedPrincipal }
            : {}),
        }),
    };
    // Plugin-scoped realtime: a plugin may publish ONLY to its
    // own topics (qualified names starting with its plugin id).
    // Without this, plugin-A could spoof plugin-B's audit-channel
    // events to subscribers — bypassing the publishing action's
    // policy gate from the subscribers' POV.
    const callerPluginId = entry.pluginId;
    const realtimeShared = this.#realtime;
    const scopedRealtime: PluginRealtimeContext = {
      publish: (qualifiedTopicName, payload) => {
        if (
          typeof qualifiedTopicName !== "string" ||
          !qualifiedTopicName.startsWith(`${callerPluginId}.`)
        ) {
          throw new Error(
            `plugin "${callerPluginId}" tried to publish to realtime topic ` +
              `"${qualifiedTopicName}" — a plugin may only publish to ` +
              `topics owned by itself (qualified name must start with ` +
              `"${callerPluginId}."). Cross-plugin notifications must go ` +
              `through a server action on the topic-owning plugin.`,
          );
        }
        realtimeShared.publish(qualifiedTopicName, payload);
      },
    };
    // Plugin-scoped state machines: a plugin may only
    // createOrRestore actors for its OWN qualified machine
    // names. Without this, a rogue plugin could spawn an actor
    // for another plugin's machine — iter 10 documented that
    // the SnapshotStore is caller-controlled so this can't
    // mutate the owning plugin's state, but spawning the actor
    // at all is unnecessary attack surface. Gate it.
    const stateMachinesShared = this.#stateMachines;
    const scopedStateMachines: PluginStateMachineContext = {
      createOrRestore: (name, instanceId, store, seedInput) => {
        if (
          typeof name !== "string" ||
          !name.startsWith(`${callerPluginId}.`)
        ) {
          throw new Error(
            `plugin "${callerPluginId}" tried to createOrRestore actor for ` +
              `state machine "${name}" — a plugin may only spawn actors ` +
              `for its own machines (qualified name must start with ` +
              `"${callerPluginId}."). Cross-plugin state changes must go ` +
              `through a server action on the machine-owning plugin.`,
          );
        }
        return stateMachinesShared.createOrRestore(
          name,
          instanceId,
          store,
          seedInput,
        );
      },
      sendAndPersist: (actor, event, instanceId, store) =>
        stateMachinesShared.sendAndPersist(actor, event, instanceId, store),
    };
    // Per-call api accessor. Mirrors the activate-time api context
    // (packages/runtime/src/activate.ts makeApiContext): `get` requires
    // the ref in consumes:[]; `getOptional` requires it in consumes:[]
    // or optionalConsumes:[]. The handler decides what to do when the
    // optional impl is undefined.
    const scopedApi = this.#makeHandlerApiContext(entry);
    const ctx: ServerActionContext<Record<string, unknown>> = {
      pluginId: entry.pluginId,
      actor: callActor,
      callId,
      auditor: auditorWithActor,
      deps,
      stateMachines: scopedStateMachines,
      realtime: scopedRealtime,
      actions: crossActions,
      api: scopedApi,
    };
    try {
      const value = (await entry.action.handler(input, ctx)) as O;
      return { ok: true, value };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? `${qualifiedName}: ${err.message}`
            : `${qualifiedName}: ${String(err)}`,
      };
    }
  }

  /**
   * Build the per-call api accessor handed to the handler via
   * `ctx.api`. Mirrors the activate-time guards in
   * `packages/runtime/src/activate.ts:makeApiContext` — `get` requires
   * the ref in `consumes:[]`; `getOptional` requires it in either
   * `consumes:[]` or `optionalConsumes:[]`. Registries built without
   * an apiRegistry (test-only paths) refuse every call with a clear
   * message; registries built without consumes info (ad-hoc tests
   * that bypassed manifest registration) skip the guard but still
   * delegate to the apiRegistry.
   */
  #makeHandlerApiContext(entry: ServerActionEntry): ServerActionApiContext {
    const apiRegistry = this.#apiRegistry;
    const consumedIds = entry.consumedIds;
    const optionalConsumedIds = entry.optionalConsumedIds;
    return Object.freeze({
      get<T>(ref: ApiRef<T>): T {
        if (apiRegistry === undefined) {
          throw new Error(
            `action "${entry.qualifiedName}" called ctx.api.get("${ref.id}") ` +
              `but the ServerActionRegistry was constructed without an ` +
              `apiRegistry — pass options.apiRegistry at host wiring time`,
          );
        }
        if (consumedIds !== undefined && !consumedIds.has(ref.id)) {
          throw new Error(
            `action "${entry.qualifiedName}" called ctx.api.get("${ref.id}") ` +
              `without declaring it in the plugin's consumes:[]. Add the ref ` +
              `to consumes (required impl) — or, if the provider may be ` +
              `absent across plugin sets, move to optionalConsumes:[] and ` +
              `call ctx.api.getOptional() instead.`,
          );
        }
        return apiRegistry.get(ref);
      },
      getOptional<T>(ref: ApiRef<T>): T | undefined {
        if (apiRegistry === undefined) {
          throw new Error(
            `action "${entry.qualifiedName}" called ` +
              `ctx.api.getOptional("${ref.id}") but the ServerActionRegistry ` +
              `was constructed without an apiRegistry — pass ` +
              `options.apiRegistry at host wiring time`,
          );
        }
        if (
          consumedIds !== undefined &&
          optionalConsumedIds !== undefined &&
          !consumedIds.has(ref.id) &&
          !optionalConsumedIds.has(ref.id)
        ) {
          throw new Error(
            `action "${entry.qualifiedName}" called ` +
              `ctx.api.getOptional("${ref.id}") without declaring it in ` +
              `the plugin's consumes:[] or optionalConsumes:[]. Optional ` +
              `deps are still deps — declare the ref so the contribution ` +
              `graph sees the relationship.`,
          );
        }
        return apiRegistry.getOptional(ref);
      },
    });
  }

  #resolveDeps(
    qualifiedName: string,
    declared: Record<string, ApiRef<unknown>> | undefined,
  ): Record<string, unknown> {
    if (declared === undefined) return EMPTY_DEPS;
    const keys = Object.keys(declared);
    if (keys.length === 0) return EMPTY_DEPS;
    if (this.#apiRegistry === undefined) {
      throw new Error(
        `action declares deps but the ServerActionRegistry was constructed without an apiRegistry — pass options.apiRegistry to ServerActionRegistry to enable dep injection (action: "${qualifiedName}")`,
      );
    }
    const out: Record<string, unknown> = {};
    for (const key of keys) {
      const ref = declared[key];
      if (ref === undefined) continue;
      out[key] = this.#apiRegistry.get(ref);
    }
    return out;
  }

  /**
   * Run the action's policy stage. Returns `{ kind: "allow", policy }`
   * on pass, `{ kind: "deny", reason }` on fail. Open policies always
   * allow; named policies route through the accessControl impl.
   *
   * Denials write a `access_control.denied` audit row via the
   * framework-level auditor.recordPolicyDenial — bypasses the
   * plugin's declared-emitters check (the channel is framework-owned).
   *
   * Production wiring MUST provide both `accessControl` and
   * `principalResolver`. Two narrow fallbacks survive for tests:
   *   - `accessControl` undefined + named policy → fail closed with
   *     a clear "access control not wired" message. (No silent
   *     open-allow — that's the auth bypass C2.)
   *   - `principalResolver` undefined + named policy → fail closed
   *     with a "no principal resolver" message. (No actor-as-kind
   *     fallback — that's the auth bypass C1.)
   * Open-policy actions skip BOTH checks and always allow.
   */
  async #evaluatePolicy(
    entry: ServerActionEntry,
    input: unknown,
    deps: Record<string, unknown>,
    callActor: string,
    callId: string,
    explicitPrincipal: AccessPrincipal | undefined,
  ): Promise<
    | {
        readonly kind: "allow";
        readonly policyMode: "open" | "named";
        readonly policyId: string | undefined;
        readonly policyReason: string | undefined;
      }
    | { readonly kind: "deny"; readonly reason: string }
  > {
    const action = entry.action;
    const policy = action.policy;
    // Open declarations always allow; nothing else runs.
    if (typeof policy === "object" && policy.kind === "open") {
      return {
        kind: "allow",
        policyMode: "open",
        policyId: undefined,
        policyReason: policy.reason,
      };
    }
    // Named-policy actions require a wired access-control impl. Fail
    // closed when missing — production must wire it; tests that don't
    // exercise access control must use open policies.
    if (this.#accessControl === undefined) {
      const reason =
        `named policy "${typeof policy === "string" ? policy : "(unknown)"}" ` +
        `requires accessControl to be wired on the ServerActionRegistry — ` +
        `construct with options.accessControl, or declare the action as ` +
        `{ kind: "open", reason: "..." } if it is intentionally unprotected`;
      await this.#recordDenial(
        entry,
        callActor,
        callId,
        typeof policy === "string" ? policy : entry.qualifiedName,
        reason,
        callActor,
        callActor,
      );
      return { kind: "deny", reason };
    }

    // Normalize the input into the target bag the policy reads from.
    // If normalize throws we deny with the underlying message —
    // typically "resource not found", which is a 4xx-ish denial.
    let target: Readonly<Record<string, unknown>>;
    if (typeof action.normalize === "function") {
      // Hand normalize a poisoned ctx — the policy stage runs BEFORE
      // the handler ctx exists, and normalize must not fan out into
      // cross-plugin actions / state machines / realtime / audit
      // events. Each side-effect surface throws loudly so a misuse
      // becomes a noisy bug, not a silent allow / orphan row.
      const normalizeCtx = makeNormalizeCtx(entry, callActor, callId, deps);
      try {
        target = await action.normalize(input, normalizeCtx);
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        await this.#recordDenial(
          entry,
          callActor,
          callId,
          typeof policy === "string" ? policy : entry.qualifiedName,
          `normalize: ${reason}`,
          callActor,
          callActor,
        );
        return { kind: "deny", reason: `normalize: ${reason}` };
      }
    } else {
      target = (input as Readonly<Record<string, unknown>>) ?? {};
    }

    // Resolve the acting principal. Explicit `options.principal` wins;
    // otherwise call the production-side resolver. Named policies
    // require one; the actor-string fallback is gone (C1).
    //
    // A resolver that THROWS (DB outage, cookie-decrypt failure, any
    // auth-layer hiccup) must fail closed — propagating the throw to
    // the caller would bypass the audit log AND turn an authz
    // failure into an unhandled exception. Caught here; the
    // exception's message becomes the denial reason.
    let principal: AccessPrincipal | undefined = explicitPrincipal;
    if (principal === undefined && this.#principalResolver !== undefined) {
      try {
        principal = await this.#principalResolver();
      } catch (err) {
        const reason = `principalResolver threw: ${
          err instanceof Error ? err.message : String(err)
        }`;
        await this.#recordDenial(
          entry,
          callActor,
          callId,
          typeof policy === "string" ? policy : entry.qualifiedName,
          reason,
          callActor,
          callActor,
        );
        return { kind: "deny", reason };
      }
    }
    if (principal === undefined) {
      const reason =
        `named policy "${typeof policy === "string" ? policy : "(unknown)"}" ` +
        `requires a principalResolver to identify the acting persona — ` +
        `construct ServerActionRegistry with options.principalResolver, or ` +
        `declare the action as { kind: "open", reason: "..." }`;
      await this.#recordDenial(
        entry,
        callActor,
        callId,
        typeof policy === "string" ? policy : entry.qualifiedName,
        reason,
        callActor,
        callActor,
      );
      return { kind: "deny", reason };
    }

    const decision = await this.#accessControl.canPerform(
      entry.qualifiedName,
      target,
      principal,
    );
    if (decision.ok) {
      return {
        kind: "allow",
        policyMode: "named",
        policyId: typeof policy === "string" ? policy : entry.qualifiedName,
        policyReason: undefined,
      };
    }
    await this.#recordDenial(
      entry,
      callActor,
      callId,
      decision.policyId,
      decision.reason,
      principal.personId,
      principal.kind,
    );
    return { kind: "deny", reason: decision.reason };
  }

  async #recordDenial(
    entry: ServerActionEntry,
    actor: string,
    callId: string,
    policyId: string,
    reason: string,
    principalId: string,
    principalKind: string = principalId,
  ): Promise<void> {
    if (this.#auditor === undefined) return;
    // Await — Auditor.recordPolicyDenial is now async (external
    // P2). Future DB-backed writers can reject; the deny result
    // is only returned after audit persists.
    await this.#auditor.recordPolicyDenial({
      pluginId: entry.pluginId,
      action: entry.qualifiedName,
      actor,
      callId,
      policyId,
      reason,
      principalId,
      principalKind,
    });
  }
}

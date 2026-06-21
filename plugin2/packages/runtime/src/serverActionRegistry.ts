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

const noopAuditor: PluginAuditorContext = Object.freeze({
  createEvent(): AuditEvent {
    const ok = Promise.resolve();
    return {
      success: () => ok,
      fail: () => ok,
    };
  },
});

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
   
  readonly consumedIds?: ReadonlySet<string>;
   
  readonly optionalConsumedIds?: ReadonlySet<string>;
}

export type ServerActionInvocationResult<O = unknown> =
  | { readonly ok: true; readonly value: O }
  | { readonly ok: false; readonly error: string };

export interface RunServerActionOptions {
  readonly actor: string;
   
  readonly callId?: string;
   
  readonly principal?: AccessPrincipal;
}

export type PrincipalResolver = () => Promise<AccessPrincipal | undefined>;

export interface ServerActionRegistryOptions {
  readonly auditor?: Auditor;
  readonly apiRegistry?: ApiRegistry;
   
  readonly stateMachines?: PluginStateMachineContext;
   
  readonly realtime?: PluginRealtimeContext;
   
  readonly accessControl?: AccessControlApi;
   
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
    // Invariant: a named (gated) policy id MUST equal the qualified action
    // name, because evaluation gates on `entry.qualifiedName` (see
    // #evaluatePolicy) — the declared string is only used for denial
    // labels. A mismatch means the author thinks they're gating on a
    // different policy than the one actually enforced. Make it a boot
    // error instead of a silent divergence. `{ kind: "open" }` opts out.
    if (typeof action.policy === "string" && action.policy !== qualifiedName) {
      throw new Error(
        `ServerActionRegistry: action "${qualifiedName}" declares policy "${action.policy}" — a named policy id must equal the qualified action name (evaluation gates on the qualified name; the declared string only labels denials). Rename the policy to "${qualifiedName}", or use { kind: "open", reason: "..." } if the action is intentionally ungated.`,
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

    

    const callActor = options.actor;
    const callId = options.callId ?? crypto.randomUUID();

    

    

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

    

    
    
    const stateMachinesShared = this.#stateMachines;
    const scopedStateMachines: PluginStateMachineContext = {
      createOrRestore: (name, instanceId, store, seedInput, opts) => {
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
          opts,
        );
      },
      sendAndPersist: (actor, event, instanceId, store) =>
        stateMachinesShared.sendAndPersist(actor, event, instanceId, store),
    };

    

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
      ...(accessDecision.principal !== undefined
        ? { principal: accessDecision.principal }
        : {}),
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
        readonly principal: AccessPrincipal | undefined;
      }
    | { readonly kind: "deny"; readonly reason: string }
  > {
    const action = entry.action;
    const policy = action.policy;
    
    if (typeof policy === "object" && policy.kind === "open") {
      return {
        kind: "allow",
        policyMode: "open",
        policyId: undefined,
        policyReason: policy.reason,
        principal: explicitPrincipal,
      };
    }

    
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

    
    
    let target: Readonly<Record<string, unknown>>;
    if (typeof action.normalize === "function") {

      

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
        principal,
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

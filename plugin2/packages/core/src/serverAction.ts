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
import type {
  AccessPrincipal,
  PolicyRef,
  TargetShape,
} from "./accessControl.js";
import type {
  ActionRef,
  ApiRef,
  PluginAuditorContext,
  PluginCrossActionContext,
  PluginRealtimeContext,
  PluginStateMachineContext,
  ServerActionApiContext,
} from "./types.js";

export type ResolvedDeps<
  D extends Record<string, ApiRef<unknown>>,
> = {
  [K in keyof D]: D[K] extends ApiRef<infer T> ? T : never;
};

export interface ServerActionContext<
  D extends Record<string, unknown> = Record<string, never>,
> {
   
  readonly pluginId: string;
   
  readonly actor: string;

  // The resolved AccessPrincipal for this call. Available whenever the
  // action has a named policy (the framework resolves principal at
  // policy-evaluation time anyway). Undefined for `{kind:"open"}`
  // actions that opt out of principal resolution.
  readonly principal?: AccessPrincipal;

  readonly callId: string;
   
  readonly auditor: PluginAuditorContext;
   
  readonly deps: D;
   
  readonly stateMachines: PluginStateMachineContext;
   
  readonly realtime: PluginRealtimeContext;
   
  readonly actions: PluginCrossActionContext;
   
  readonly api: ServerActionApiContext;
}

 
export interface ServerAction<I = unknown, O = unknown> {
   
  readonly name: string;
   
  readonly ref?: ActionRef<I, O>;
   
  readonly deps?: Record<string, ApiRef<unknown>>;
   
  readonly policy: PolicyRef;
   
  readonly targetShape: TargetShape;
   
  normalize?(
    input: I,
    ctx: ServerActionContext<Record<string, unknown>>,
  ): Promise<Readonly<Record<string, unknown>>>;
   
  validateInput(raw: unknown): I;
   
  handler(
    input: I,
    ctx: ServerActionContext<Record<string, unknown>>,
  ): Promise<O>;
}

export type AnyServerAction = ServerAction<unknown, unknown>;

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

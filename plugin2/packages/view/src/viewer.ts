/**
 * Viewer — the read-side persona + access-control gate.
 *
 * Every composing page repeats the same dance: get the identity api,
 * read the active persona, null-guard it, get the access-control api,
 * then call canPerform/canRead with a `{ personId, kind }` principal
 * built by hand. That boilerplate is duplicated across five plugins
 * (matter-workspace, directory, messages, matter, pwn). `resolveViewer`
 * collapses it to one call returning a `Viewer` whose `can`/`canRead`
 * close over the resolved principal + api.
 *
 * This is the read-side symmetric counterpart to @plugin/runtime's
 * Mutator: pure, per-request, no caching of its own (the host binds
 * the apis request-scoped).
 */
import {
  accessControlApiRef,
  identityApiRef,
  type ApiRef,
  type Persona,
  type PersonaKind,
} from "@plugin/core";

/**
 * The minimal slice of the page-render context the view layer needs.
 * `PageRenderContext` (from @plugin/ui) satisfies this structurally, so
 * pages pass `ctx` directly and @plugin/view need not depend on
 * @plugin/ui (which carries React/client code).
 */
export interface ViewerContext {
  getApi<T>(ref: ApiRef<T>): Promise<T>;
}

export type PolicyTarget = Readonly<Record<string, unknown>>;

export interface Viewer {
  readonly id: string;
  readonly kind: PersonaKind;
  readonly persona: Persona;
  /** canPerform a write policy (the qualifiedName) against a target. */
  can(action: string, target?: PolicyTarget): Promise<boolean>;
  /** canRead a read policy against a target. */
  canRead(policyId: string, target?: PolicyTarget): Promise<boolean>;
}

/**
 * Resolve the active persona and bind an access-control gate in one
 * call. Returns `undefined` when there is no active persona — the page
 * should then `notFound()` / redirect, exactly as the hand-rolled
 * guard did.
 */
export async function resolveViewer(
  ctx: ViewerContext,
): Promise<Viewer | undefined> {
  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();
  if (persona == null) return undefined;

  const accessControl = await ctx.getApi(accessControlApiRef);
  const principal = { personId: persona.id, kind: persona.kind };

  return {
    id: persona.id,
    kind: persona.kind,
    persona,
    async can(action, target = {}) {
      return (await accessControl.canPerform(action, target, principal)).ok;
    },
    async canRead(policyId, target = {}) {
      return (await accessControl.canRead(policyId, target, principal)).ok;
    },
  };
}

/**
 * Filter a list of action descriptors to those the viewer may perform
 * against `target`. The qualifiedName IS the policy id (framework
 * invariant), so a descriptor only needs that field. All checks run
 * concurrently — this captures the `Promise.all(actions.map(canPerform))`
 * pattern pages copy-paste.
 */
export async function allowedActions<
  A extends { readonly qualifiedName: string },
>(
  viewer: Viewer,
  actions: readonly A[],
  target: PolicyTarget,
): Promise<A[]> {
  const verdicts = await Promise.all(
    actions.map((a) => viewer.can(a.qualifiedName, target)),
  );
  return actions.filter((_, i) => verdicts[i] === true);
}

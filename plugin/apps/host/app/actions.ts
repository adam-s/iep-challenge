"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import type { Op } from "@plugin/core";
import type { ServerActionInvocationResult } from "@plugin/runtime";
import { getHost } from "../src/boot.js";

export interface SetPersonaResult {
  readonly ok: boolean;
  readonly error?: string;
}

/**
 * Server action: set the dev-mode persona cookie. The AuthService
 * validates the id against its directory; an unknown id throws and
 * we surface the error to the caller without setting the cookie.
 */
export async function setPersonaCookieAction(
  personaId: string,
): Promise<SetPersonaResult> {
  const { auth } = await getHost();
  let value: string;
  try {
    value = auth.buildPersonaCookieValue(personaId);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
  const cookieStore = await cookies();
  cookieStore.set(auth.cookieName, value, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    // 30-day expiry; dev only.
    maxAge: 60 * 60 * 24 * 30,
  });
  revalidatePath("/");
  return { ok: true };
}

export interface ApplyOpsResult {
  readonly ok: true;
  readonly appliedAt: string;
  readonly modifiedLayerCount: number;
}

export interface ApplyOpsError {
  readonly ok: false;
  readonly error: string;
}

/**
 * Server action: applies buffered Ops via the host Mutator.
 *
 * On success: revalidates /admin/[section] so the next render shows the
 * post-apply merged view.
 * On failure: returns a typed error result (no exception across the
 * server-action boundary).
 */
export async function applyOpsAction(
  ops: readonly Op[],
): Promise<ApplyOpsResult | ApplyOpsError> {
  if (ops.length === 0) {
    return {
      ok: true,
      appliedAt: new Date().toISOString(),
      modifiedLayerCount: 0,
    };
  }
  try {
    const { mutator, auth } = await getHost();
    const cookieStore = await cookies();
    const persona = await auth.getCurrentPersona({
      cookies: {
        get(name: string) {
          const c = cookieStore.get(name);
          return c === undefined ? undefined : { value: c.value };
        },
      },
    });
    const actor = persona !== null ? persona.id : "anonymous";
    const result = await mutator.apply(ops, actor);
    // Revalidate the admin section path so the server component re-renders
    // with the updated merged config. Each section path covers its own URL.
    revalidatePath("/admin");
    revalidatePath("/admin/[section]", "page");
    return {
      ok: true,
      appliedAt: result.appliedAt,
      modifiedLayerCount: result.modifiedLayers.size,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Server action: invokes a contributed server action by qualified
 * name. The host's ServerActionRegistry validates the input and runs
 * the typed handler. Result is structured so the client component can
 * render success/error inline without exceptions across the boundary.
 *
 * The actor is resolved from the dev persona cookie via AuthService.
 * If no persona is set, the action runs as the anonymous sentinel
 * "anonymous"; callers that require a real persona should reject
 * inside their handler. Tranche 1.3 lands the wiring; per-action
 * authorization (which personas may invoke which actions) is a
 * Tranche-4/5 server-action concern.
 */
export async function runServerAction(
  qualifiedName: string,
  rawInput: unknown,
): Promise<ServerActionInvocationResult> {
  const { instance, auth } = await getHost();
  const cookieStore = await cookies();
  const persona = await auth.getCurrentPersona({
    cookies: {
      get(name: string) {
        const c = cookieStore.get(name);
        return c === undefined ? undefined : { value: c.value };
      },
    },
  });
  const actor = persona !== null ? persona.id : "anonymous";
  // Pass the resolved persona as the access-control principal
  // (Tranche H.1 / H.1.1). Without this, named-policy actions
  // would fail closed in the real host: the registry refuses to
  // authorize a named policy when neither `principal` nor a wired
  // `principalResolver` is available. AuthService's Persona
  // shape ({ id, kind }) maps directly onto AccessPrincipal
  // ({ personId, kind }).
  return instance.serverActionRegistry.run(qualifiedName, rawInput, {
    actor,
    ...(persona !== null
      ? { principal: { personId: persona.id, kind: persona.kind } }
      : {}),
  });
}

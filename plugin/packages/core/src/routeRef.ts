/**
 * createRouteRef / createExternalRouteRef — typed handles to routes
 * the host owns.
 *
 * Per D-0030: plugins declare route refs alongside ApiRefs and
 * ActionRefs. The host binds each ref to a URL pattern at boot via
 * `bindRoutes({ ... })`. Client components resolve a URL via
 * `useRouteRef(ref)(params)` — no hardcoded paths in plugin source.
 *
 * Internal refs name routes the plugin owns. External refs name
 * routes the plugin links TO without knowing the implementing
 * plugin (the host wires external → internal at composition).
 *
 * Params are typed via a phantom record so the call site is
 * compile-time-checked against the ref's declaration.
 *
 * @example
 *   export const meetingDetailRouteRef = createRouteRef<
 *     { meetingId: string }
 *   >({ id: "meetings.detail", params: ["meetingId"] });
 */
import type { ExternalRouteRef, RouteRef } from "./types.js";

export function createRouteRef<
  P extends Record<string, string> = Record<string, never>,
>(config: {
  readonly id: string;
  readonly params?: readonly (keyof P & string)[];
}): RouteRef<P> {
  if (typeof config?.id !== "string" || config.id.length === 0) {
    throw new TypeError(
      "createRouteRef: `id` is required and must be a non-empty string",
    );
  }
  return Object.freeze({
    id: config.id,
    kind: "internal",
    params: Object.freeze([...(config.params ?? [])]) as readonly (keyof P &
      string)[],
  });
}

export function createExternalRouteRef<
  P extends Record<string, string> = Record<string, never>,
>(config: {
  readonly id: string;
  readonly params?: readonly (keyof P & string)[];
}): ExternalRouteRef<P> {
  if (typeof config?.id !== "string" || config.id.length === 0) {
    throw new TypeError(
      "createExternalRouteRef: `id` is required and must be a non-empty string",
    );
  }
  return Object.freeze({
    id: config.id,
    kind: "external",
    params: Object.freeze([...(config.params ?? [])]) as readonly (keyof P &
      string)[],
  });
}

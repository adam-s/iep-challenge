/**
 * createActionRef — typed handle to a server action.
 *
 * Per D-0029: action refs live in `@plugin/core` next to ApiRef. A
 * ref carries the action's qualified id (`${pluginId}.${localName}`)
 * and phantom I/O types so client components can invoke the action
 * through `useServerAction(ref)(input)` without typing a magic
 * string. The hook resolves the runner from React context (the
 * host provides it once at the app shell); the runner is the
 * single Next `"use server"` function that calls into the host's
 * ServerActionRegistry.
 *
 * The lookup remains string-keyed at the registry level — refs only
 * carry compile-time information across the client/server boundary.
 * That keeps the wire format unchanged.
 *
 * @example
 *   export const adjournActionRef = createActionRef<
 *     AdjournInput,
 *     MeetingStateChangedOutput
 *   >({ id: "meetings.adjournMeeting" });
 */
import type { ActionRef } from "./types.js";

export function createActionRef<I, O>(config: {
  id: string;
}): ActionRef<I, O> {
  if (typeof config?.id !== "string" || config.id.length === 0) {
    throw new TypeError(
      "createActionRef: `id` is required and must be a non-empty string",
    );
  }
  return Object.freeze({ id: config.id });
}

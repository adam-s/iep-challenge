/**
 * MessageApi singleton binding — bind-on-activate seam for the
 * framework-gated server actions in `./framework-actions.ts`.
 *
 * Plugins cannot consume their own ApiRef (self-loop in the
 * activation-order graph), so the messages plugin's own framework
 * action handlers reach the live `MessageApiImpl` through this
 * module-level singleton instead of through `ctx.deps`. activate()
 * builds the impl, registers it as `messageApiRef` for OTHER plugins,
 * AND binds it here for this plugin's own handlers.
 *
 * HMR-safe: the slot lives on globalThis via hmrSingleton so
 * Next.js bundling each "use server" boundary with its own copy of
 * this module doesn't strand the binding. See CLAUDE.md "patterns
 * learned the hard way" — module-scope singletons leak under HMR.
 */
import { hmrSingleton } from "@plugin/runtime";
import type { MessageApi } from "./types.js";

interface MessageApiSlot {
  bound: MessageApi | undefined;
}
const slot = hmrSingleton<MessageApiSlot>("plugin-messages.bound", () => ({
  bound: undefined,
}));

export function bindMessageApi(api: MessageApi): void {
  slot.read().bound = api;
}

export function getBoundMessageApi(): MessageApi {
  const bound = slot.read().bound;
  if (bound === undefined) {
    throw new Error(
      "messages: MessageApi not bound — plugin activate() must call bindMessageApi(api)",
    );
  }
  return bound;
}

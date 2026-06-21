/**
 * hmrSingleton — pin module state to `globalThis` so it survives
 * Next.js HMR.
 *
 * Why: Next dev re-evaluates a module every time its source changes.
 * A plain `let cached = undefined` at module scope creates a fresh
 * `undefined` on every reload — the old singleton (and any pooled
 * resources it held: DB connections, websocket subscriptions, in-
 * flight actor snapshots) leaks. Pinning the slot on `globalThis`
 * is the only object the module system doesn't replace, so the
 * singleton genuinely persists.
 *
 * The bug this guards: a 5-hour dev session leaked 97 of 100
 * Postgres connections through composed plugin services before the
 * pattern was adopted. See CLAUDE.md "patterns learned the hard way"
 * (the module-scope singleton entry).
 *
 * What this helper replaces: the per-file
 *   declare global { var __pluginThing: T | undefined }
 *   function state(): T { … globalThis.__pluginThing = … }
 *   export function resetThing(): void { globalThis.__pluginThing = undefined }
 * boilerplate, which was duplicated five times across the workspace.
 *
 * Usage:
 *   const apis = hmrSingleton("meetingsApis",
 *     () => ({} as Partial<MeetingsPluginApis>));
 *   apis.read().publishEvent = …;            // mutate the held value
 *   apis.reset();                            // test-only fresh-factory
 *
 * `factory` runs ONCE per process (first read after reset).
 */
export interface HmrSingleton<T> {
  /** Get the held value (lazy-initialized on first call). */
  read(): T;
  /** Drop the held value so the next `read()` re-invokes `factory`. */
  reset(): void;
}

interface HmrSlotMap {
  [key: string]: unknown;
}

// One namespace object on globalThis hosts every singleton; the
// per-call key indexes into it. Keeps the global-namespace surface
// down to a single property regardless of how many singletons exist.
const NAMESPACE = "__plugin_hmr_singletons__";

declare global {
  var __plugin_hmr_singletons__: HmrSlotMap | undefined;
}

function slots(): HmrSlotMap {
  if (globalThis[NAMESPACE] === undefined) {
    globalThis[NAMESPACE] = {};
  }
  return globalThis[NAMESPACE];
}

export function hmrSingleton<T>(
  key: string,
  factory: () => T,
): HmrSingleton<T> {
  return {
    read(): T {
      const s = slots();
      if (!(key in s)) {
        s[key] = factory();
      }
      return s[key] as T;
    },
    reset(): void {
      const s = slots();
      delete s[key];
    },
  };
}

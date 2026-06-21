// Bind-on-activate singleton for the IepApi.
//
// A plugin cannot consume its own ApiRef as a server-action dep
// (self-loop in the activation-order graph). The messages plugin
// solved this with bind/get on a module-level reference; we mirror
// that here. Activate calls bindIepApi(impl); the action handlers
// call getBoundIepApi() at invocation time.
//
// HMR-safe: the slot lives on globalThis via hmrSingleton so
// Next.js bundling each "use server" boundary with its own copy of
// this module doesn't strand the binding in an unreachable closure.
// See CLAUDE.md "patterns learned the hard way" — module-scope
// singletons leak under HMR.

import { hmrSingleton } from "@plugin/runtime";
import type { IepApi } from "./iepApi.js";

interface IepApiSlot {
  bound: IepApi | undefined;
}
const slot = hmrSingleton<IepApiSlot>("plugin-iep.bound", () => ({
  bound: undefined,
}));

export function bindIepApi(impl: IepApi): void {
  slot.read().bound = impl;
}

export function getBoundIepApi(): IepApi {
  const bound = slot.read().bound;
  if (bound === undefined) {
    throw new Error(
      "plugin-iep: IepApi requested before activate() bound it",
    );
  }
  return bound;
}

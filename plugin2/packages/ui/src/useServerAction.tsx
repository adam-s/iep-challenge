/**
 * useServerAction — typed client hook for invoking a server action
 * by ref. Per D-0029: client components never type a magic string
 * for the qualified name; they pass an ActionRef and get a typed
 * callable.
 *
 * The hook reads the runner from React context. The host installs
 * the runner once (typically in its root layout) via
 * `<ServerActionProvider runner={runServerAction}>`. The runner
 * itself is the single Next "use server" function — the wire
 * format doesn't change, only the client-side type layer.
 *
 * Why a context (vs. a direct import): keeping plugin code from
 * importing `@/app/actions` is the seam that lets the same plugin
 * work in a non-Next host. The host owns the runner; plugins use
 * the hook.
 */
"use client";

import {
  createContext,
  useContext,
  type ReactNode,
} from "react";
import type { ActionRef } from "@plugin/core";

export type ServerActionResult<O = unknown> =
  | { readonly ok: true; readonly value: O }
  | { readonly ok: false; readonly error: string };

export type ServerActionRunner = (
  qualifiedName: string,
  rawInput: unknown,
) => Promise<ServerActionResult<unknown>>;

const ServerActionContext = createContext<ServerActionRunner | null>(null);

export function ServerActionProvider({
  runner,
  children,
}: {
  readonly runner: ServerActionRunner;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <ServerActionContext.Provider value={runner}>
      {children}
    </ServerActionContext.Provider>
  );
}

export function useServerAction<I, O>(
  ref: ActionRef<I, O>,
): (input: I) => Promise<ServerActionResult<O>> {
  const runner = useContext(ServerActionContext);
  if (runner === null) {
    throw new Error(
      `useServerAction("${ref.id}"): no ServerActionProvider in the tree — the host must wrap its layout with <ServerActionProvider runner={runServerAction}>`,
    );
  }
  return (input: I) =>
    runner(ref.id, input) as Promise<ServerActionResult<O>>;
}

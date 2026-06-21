/**
 * useHello — the exemplar plugin data-access hook. THIS IS THE PATTERN
 * downstream plugins copy: a component shouldn't wire `useApi` + React Query +
 * identity + config + the policy affordance by hand. Encapsulate all of it in
 * one `useX()` hook per plugin and return a small, declarative surface; the
 * page just renders it. It crosses every frontend seam in one place:
 *   - useApi(helloApiRef)   → the typed tRPC client (stamps the persona header),
 *   - useIdentity()         → the active persona (reactive: re-renders on switch),
 *   - useApi(configApiRef)  → the frontend-projected config (the `banner`),
 *   - useQuery / useMutation → reactive server-state + invalidation,
 *   - evaluate(policy, …)   → the AFFORDANCE, the SAME policy the server enforces.
 *
 * Returns the React Query result/mutation objects directly so the page keeps
 * full control of pending/error states; the page owns transient UI (the note
 * draft), the hook owns the data wiring.
 */
import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { configApiRef, evaluate, useApi, useIdentity } from "@keystone/frontend-plugin-api";
import type { Principal } from "@keystone/frontend-plugin-api";
import { HELLO_PLUGIN_ID, helloGreetPolicy, type HelloStatus } from "@keystone/plugin-hello-common";
import { helloApiRef } from "./api.js";

export interface UseHello {
  /** The active persona (reactive). */
  readonly principal: Principal;
  /** The frontend-visible banner from config (undefined if unset). */
  readonly banner: string | undefined;
  /** The greeter status query (state machine + hits). */
  readonly status: UseQueryResult<HelloStatus>;
  /** Greet with a note; invalidates status on success. */
  readonly greet: UseMutationResult<HelloStatus, Error, string>;
  /** Reset to idle; invalidates status on success. */
  readonly reset: UseMutationResult<HelloStatus, Error, void>;
  /** The affordance — the same policy the backend enforces, evaluated locally. */
  readonly canGreet: boolean;
}

export function useHello(): UseHello {
  const client = useApi(helloApiRef);
  const principal = useIdentity();
  const banner = useApi(configApiRef).getOptionalConfig(HELLO_PLUGIN_ID)?.getOptionalString("banner");

  const queryClient = useQueryClient();
  const statusKey = ["hello", "status", principal.id];
  const invalidate = () => queryClient.invalidateQueries({ queryKey: statusKey });

  const status = useQuery({ queryKey: statusKey, queryFn: () => client.status.query() });
  const greet = useMutation({ mutationFn: (note: string) => client.greet.mutate({ note }), onSuccess: invalidate });
  const reset = useMutation({ mutationFn: () => client.reset.mutate(), onSuccess: invalidate });

  const canGreet = evaluate(helloGreetPolicy, { principal, target: {} }).allowed;

  return { principal, banner, status, greet, reset, canGreet };
}

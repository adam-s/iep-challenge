/**
 * useCaseload — the caseload surface's data-access hook. Encapsulates the
 * frontend seams the page would otherwise wire by hand:
 *   - useApi(caseloadApiRef)  → the typed tRPC client (stamps the persona header),
 *   - useIdentity()           → the active persona (reactive: re-renders on switch),
 *   - useQuery                → the per-persona caseload (keyed by principal.id, so
 *                               switching persona refetches that persona's roster),
 *   - eventsApiRef            → realtime: invalidate on CASELOAD_TOPIC so an
 *                               upstream change refreshes the open view.
 *
 * The surface is a thin renderer — every row + cell is assembled server-side, so
 * the hook just returns the React Query result.
 */
import { useEffect } from "react";
import { useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { eventsApiRef, useApi, useIdentity } from "@keystone/frontend-plugin-api";
import type { Principal } from "@keystone/frontend-plugin-api";
import { CASELOAD_TOPIC, type CaseloadRow } from "@keystone/plugin-caseload-common";
import { caseloadApiRef } from "./api.js";

/** The query key, per persona. One source so the query + its invalidation can't drift apart. */
export const caseloadQueryKey = (principalId: string): readonly unknown[] => ["caseload", "list", principalId];

export interface UseCaseload {
  /** The active persona (reactive). */
  readonly principal: Principal;
  /** The signed-in principal's caseload (spine + contributor cells). */
  readonly caseload: UseQueryResult<readonly CaseloadRow[]>;
}

export function useCaseload(): UseCaseload {
  const client = useApi(caseloadApiRef);
  const events = useApi(eventsApiRef);
  const principal = useIdentity();
  const queryClient = useQueryClient();

  const queryKey = caseloadQueryKey(principal.id);
  const caseload = useQuery({ queryKey, queryFn: () => client.list.query() });

  // Realtime: any upstream change published on the surface topic refreshes the view.
  useEffect(
    () => events.subscribe(CASELOAD_TOPIC, () => void queryClient.invalidateQueries({ queryKey: caseloadQueryKey(principal.id) })),
    [events, queryClient, principal.id],
  );

  return { principal, caseload };
}

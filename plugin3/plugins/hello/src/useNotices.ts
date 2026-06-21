/**
 * useNotices — the realtime + cross-role data-access hook for the shared notice
 * board. It is the exemplar of the **invalidate-on-event** pattern downstream
 * plugins copy: subscribe to the plugin's realtime topic via `eventsApiRef`, and
 * when an event arrives, invalidate the React Query key so it refetches. Because
 * the board is shared (one query key for all personas, not keyed by principal),
 * a staff post reaches a parent's OPEN view live — staff posts → backend
 * publishes `hello/notices` → every client invalidates + refetches → parent sees
 * it without a manual refresh. `canPost` is the isomorphic affordance (staff-only).
 */
import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { eventsApiRef, evaluate, useApi, useIdentity } from "@keystone/frontend-plugin-api";
import { HELLO_NOTICES_TOPIC, helloPostNoticePolicy, type Notice } from "@keystone/plugin-hello-common";
import { helloApiRef } from "./api.js";

const NOTICES_KEY = ["hello", "notices"] as const;

export interface UseNotices {
  readonly notices: UseQueryResult<ReadonlyArray<Notice>>;
  readonly post: UseMutationResult<Notice, Error, string>;
  /** The affordance — the same policy the backend enforces (staff/admin only). */
  readonly canPost: boolean;
}

export function useNotices(): UseNotices {
  const client = useApi(helloApiRef);
  const events = useApi(eventsApiRef);
  const principal = useIdentity();
  const queryClient = useQueryClient();

  const notices = useQuery({ queryKey: NOTICES_KEY, queryFn: () => client.notices.query() });
  const post = useMutation({
    mutationFn: (text: string) => client.postNotice.mutate({ text }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: NOTICES_KEY }),
  });

  // Realtime: any persona's post invalidates every open client's board.
  useEffect(
    () => events.subscribe(HELLO_NOTICES_TOPIC, () => void queryClient.invalidateQueries({ queryKey: NOTICES_KEY })),
    [events, queryClient],
  );

  const canPost = evaluate(helloPostNoticePolicy, { principal, target: {} }).allowed;
  return { notices, post, canPost };
}

/**
 * useThread — the data-access + realtime hook for a document's conversation.
 * Loads the document thread (the root document + its comments) via React Query,
 * exposes a `comment` mutation, and subscribes to MESSAGES_TOPIC so a comment
 * posted elsewhere invalidates → refetches the open thread (the hello/useNotices
 * invalidate-on-event pattern).
 */
import { useEffect } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { eventsApiRef, useApi, useIdentity } from "@keystone/frontend-plugin-api";
import { MESSAGES_TOPIC, type DocumentThread, type SendResult } from "@keystone/plugin-messages-core-common";
import { IEP_TOPIC } from "@keystone/plugin-iep-common";
import { messagesApiRef } from "./api.js";

export interface UseThread {
  readonly thread: UseQueryResult<DocumentThread>;
  readonly comment: UseMutationResult<SendResult, Error, string>;
}

export function useThread(documentId: string): UseThread {
  const client = useApi(messagesApiRef);
  const events = useApi(eventsApiRef);
  const principal = useIdentity();
  const queryClient = useQueryClient();
  // Key by the active persona so switching personas refetches that viewer's
  // FERPA-scoped thread (each persona sees a different slice).
  const key = ["messages", "thread", documentId, principal.id] as const;

  const thread = useQuery({ queryKey: key, queryFn: () => client.getDocumentThread.query({ documentId }) });
  const comment = useMutation({
    mutationFn: (body: string) => client.commentOnDocument.mutate({ documentId, body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  // Realtime: a comment (MESSAGES_TOPIC) OR an IEP lifecycle change (IEP_TOPIC —
  // a signature, the in-effect flip) invalidates the open thread, since the
  // timeline interleaves both. A signer's other tab refreshes its timeline live,
  // not just its merge-box roster.
  useEffect(() => {
    const invalidate = (): void => void queryClient.invalidateQueries({ queryKey: key });
    const unsubMessages = events.subscribe(MESSAGES_TOPIC, invalidate);
    const unsubIep = events.subscribe(IEP_TOPIC, invalidate);
    return () => {
      unsubMessages();
      unsubIep();
    };
  }, [events, queryClient, documentId, principal.id]);

  return { thread, comment };
}

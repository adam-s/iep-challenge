/**
 * useMatterEvents — the matter's workflow MILESTONE events (evaluation proposed,
 * consent granted, …), reconstructed backend-side from the audit log of every
 * workflow on the matter. These interleave into the Change/PR timeline as typed
 * items beside the IEP document's own comments + lifecycle events. Subscribes to
 * WORKFLOW_TOPIC so any stage advance on the matter refetches live (the same
 * shared signal the State-timeline tree listens on).
 */
import { useEffect } from "react";
import { useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { eventsApiRef, useApi, useIdentity } from "@keystone/frontend-plugin-api";
import { WORKFLOW_TOPIC } from "@keystone/plugin-workflow-common";
import type { TimelineEvent } from "@keystone/plugin-messages-core-common";
import { messagesApiRef } from "./api.js";

export function useMatterEvents(matterId: string): UseQueryResult<readonly TimelineEvent[]> {
  const client = useApi(messagesApiRef);
  const events = useApi(eventsApiRef);
  const principal = useIdentity();
  const queryClient = useQueryClient();
  // Key by persona — each viewer's matter-access gate may differ.
  const key = ["messages", "matter-events", matterId, principal.id] as const;

  const query = useQuery({ queryKey: key, queryFn: () => client.getMatterEvents.query({ matterId }) });

  useEffect(
    () => events.subscribe(WORKFLOW_TOPIC, () => void queryClient.invalidateQueries({ queryKey: key })),
    [events, queryClient, matterId, principal.id],
  );

  return query;
}

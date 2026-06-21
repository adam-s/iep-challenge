/**
 * useWorkflowTree — the matter's workflows as a StateTimeline tree (the
 * State-timeline tab) AND the source for the Change-tab journey. A read; the server
 * derives the tree from each workflow's current state via the lifecycle specs.
 * Subscribes to the SHARED WORKFLOW_TOPIC so ANY stage change (consent, evaluation,
 * signing, …) refetches the tree live — without subscribing to each plugin's topic.
 */
import { useEffect } from "react";
import { useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { eventsApiRef, useApi, useIdentity } from "@keystone/frontend-plugin-api";
import { WORKFLOW_TOPIC } from "@keystone/plugin-workflow-common";
import type { WorkflowTreeNode } from "@keystone/plugin-caseload-common";
import { caseloadApiRef } from "./api.js";

export function useWorkflowTree(matterId: string): UseQueryResult<readonly WorkflowTreeNode[]> {
  const client = useApi(caseloadApiRef);
  const events = useApi(eventsApiRef);
  const principal = useIdentity();
  const queryClient = useQueryClient();
  const key = ["caseload", "workflowTree", matterId, principal.id] as const;

  const query = useQuery({ queryKey: key, queryFn: () => client.workflowTree.query({ matterId }) });

  useEffect(
    () => events.subscribe(WORKFLOW_TOPIC, () => void queryClient.invalidateQueries({ queryKey: key })),
    [events, queryClient, matterId, principal.id],
  );

  return query;
}

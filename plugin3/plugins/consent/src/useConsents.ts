/**
 * useConsents — the realtime data-access for a matter's parent-consent workflows.
 * Lists the matter's consents and exposes the four lifecycle mutations (staff
 * `request`; family `grant`/`refuse`/`revoke`). Subscribes to CONSENT_TOPIC so a
 * change by EITHER role reaches the other's open view live (staff requests →
 * parent's tab refetches → the request appears without a refresh). The two `can*`
 * flags are role affordances (the server enforces the full policy incl. matter
 * access — the parent must hold the GUARDIAN_OF edge).
 */
import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { eventsApiRef, useApi, useIdentity } from "@keystone/frontend-plugin-api";
import { CONSENT_TOPIC, type ConsentPurpose, type ConsentView } from "@keystone/plugin-consent-common";
import { consentApiRef } from "./api.js";

export interface RequestArgs {
  readonly purpose: ConsentPurpose;
  readonly summary: string;
}
type Id = { readonly workflowId: string };

export interface UseConsents {
  readonly consents: UseQueryResult<readonly ConsentView[]>;
  readonly request: UseMutationResult<ConsentView, Error, RequestArgs>;
  readonly grant: UseMutationResult<ConsentView, Error, Id>;
  readonly refuse: UseMutationResult<ConsentView, Error, Id>;
  readonly revoke: UseMutationResult<ConsentView, Error, Id>;
  /** Affordance — staff may request (server also enforces matter access). */
  readonly canRequest: boolean;
  /** Affordance — the family/student may respond (server also enforces the GUARDIAN_OF edge). */
  readonly canRespond: boolean;
}

export function useConsents(matterId: string): UseConsents {
  const client = useApi(consentApiRef);
  const events = useApi(eventsApiRef);
  const principal = useIdentity();
  const queryClient = useQueryClient();
  const key = ["consent", "list", matterId] as const;
  const invalidate = (): void => void queryClient.invalidateQueries({ queryKey: key });

  const consents = useQuery({ queryKey: key, queryFn: () => client.listConsents.query({ matterId }) });
  const request = useMutation({ mutationFn: (a: RequestArgs) => client.request.mutate({ matterId, purpose: a.purpose, summary: a.summary }), onSuccess: invalidate });
  const grant = useMutation({ mutationFn: (a: Id) => client.grant.mutate(a), onSuccess: invalidate });
  const refuse = useMutation({ mutationFn: (a: Id) => client.refuse.mutate(a), onSuccess: invalidate });
  const revoke = useMutation({ mutationFn: (a: Id) => client.revoke.mutate(a), onSuccess: invalidate });

  // Realtime: any persona's lifecycle change invalidates every open client's list.
  useEffect(() => events.subscribe(CONSENT_TOPIC, invalidate), [events, queryClient]);

  const canRequest = principal.kind === "case_manager" || principal.kind === "administrator";
  const canRespond = principal.kind === "family" || principal.kind === "student";
  return { consents, request, grant, refuse, revoke, canRequest, canRespond };
}

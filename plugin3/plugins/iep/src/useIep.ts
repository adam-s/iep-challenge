/**
 * useIep — the data-access + realtime hook for an IEP's signing. Loads the IepView
 * (signatures + signingOpen) via React Query, exposes a `sign` mutation, and
 * subscribes to IEP_TOPIC so a co-signer's signature elsewhere refreshes both this
 * view AND the conversation timeline (the signature is a timeline event in the
 * messages thread keyed by the SAME id — the IEP document is the thread root).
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
import { IEP_TOPIC, type IepView, type SignAsRoleInput } from "@keystone/plugin-iep-common";
import { iepApiRef } from "./api.js";

/** The §300.321(a)(4) posture (agree | agree_with_exceptions | disagree) — the input's own enum. */
export type SignaturePosture = SignAsRoleInput["posture"];

export interface SignArgs {
  readonly role: string;
  readonly posture: SignaturePosture;
}

export interface UseIep {
  readonly iep: UseQueryResult<IepView>;
  readonly sign: UseMutationResult<IepView, Error, SignArgs>;
  /** Withdraw the caller's OWN current signature (§300.300(b)(4) — a standing right, no window). */
  readonly revoke: UseMutationResult<IepView, Error, { readonly role: string }>;
}

export function useIep(iepId: string): UseIep {
  const client = useApi(iepApiRef);
  const events = useApi(eventsApiRef);
  const principal = useIdentity();
  const queryClient = useQueryClient();
  const key = ["iep", iepId, principal.id] as const;
  // The IEP id IS the conversation's thread-root document id, so signing must also
  // refresh the thread (the new "signed" / "in effect" timeline event).
  const refresh = (): void => {
    void queryClient.invalidateQueries({ queryKey: key });
    void queryClient.invalidateQueries({ queryKey: ["messages", "thread", iepId] });
  };

  const iep = useQuery({ queryKey: key, queryFn: () => client.getIep.query({ iepId }) });
  const sign = useMutation({
    mutationFn: (args: SignArgs) => client.signAsRole.mutate({ iepId, role: args.role, posture: args.posture }),
    onSuccess: refresh,
  });
  const revoke = useMutation({
    mutationFn: (args: { readonly role: string }) => client.revokeSignature.mutate({ iepId, role: args.role }),
    onSuccess: refresh,
  });

  useEffect(() => events.subscribe(IEP_TOPIC, refresh), [events, queryClient, iepId, principal.id]);

  return { iep, sign, revoke };
}

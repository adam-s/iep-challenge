/**
 * useEvaluations — realtime data-access for a matter's evaluation workflows. Lists
 * the evaluations and exposes the lifecycle mutations. The parent-consent step is
 * REUSED from the consent plugin (the family grants on the consent card); the
 * evaluation card's consent_pending action is a STAFF confirm (consentGranted /
 * consentRefused) once that consent is in. Subscribes to EVALUATION_TOPIC so any
 * role's change reaches the other's open view live. `canManage` / `canReport` are
 * role affordances (the server enforces the full policy incl. matter access).
 */
import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { eventsApiRef, useApi, useIdentity } from "@keystone/frontend-plugin-api";
import { EVALUATION_TOPIC, type EvaluationKind, type EvaluationView } from "@keystone/plugin-evaluation-common";
import { evaluationApiRef } from "./api.js";

type Id = { readonly workflowId: string };
type IdNote = Id & { readonly note?: string };

export interface UseEvaluations {
  readonly evaluations: UseQueryResult<readonly EvaluationView[]>;
  readonly propose: UseMutationResult<EvaluationView, Error, { readonly kind: EvaluationKind; readonly summary: string }>;
  readonly startReed: UseMutationResult<EvaluationView, Error, Id>;
  readonly skipReed: UseMutationResult<EvaluationView, Error, Id>;
  readonly completeReed: UseMutationResult<EvaluationView, Error, IdNote>;
  readonly determineNoMoreData: UseMutationResult<EvaluationView, Error, IdNote>;
  readonly consentGranted: UseMutationResult<EvaluationView, Error, Id>;
  readonly consentRefused: UseMutationResult<EvaluationView, Error, Id>;
  readonly submitReport: UseMutationResult<EvaluationView, Error, { readonly workflowId: string; readonly summary?: string }>;
  readonly handOff: UseMutationResult<EvaluationView, Error, Id>;
  readonly withdraw: UseMutationResult<EvaluationView, Error, Id>;
  /** Staff drive (propose, REED, consent-confirm, hand off, withdraw). */
  readonly canManage: boolean;
  /** Submit the report (the evaluator, or staff). */
  readonly canReport: boolean;
}

export function useEvaluations(matterId: string): UseEvaluations {
  const client = useApi(evaluationApiRef);
  const events = useApi(eventsApiRef);
  const principal = useIdentity();
  const queryClient = useQueryClient();
  const key = ["evaluation", "list", matterId] as const;
  const invalidate = (): void => void queryClient.invalidateQueries({ queryKey: key });
  // Each m(...) is one unconditional useMutation call in a fixed order (rules-of-hooks safe).
  const m = <V>(fn: (v: V) => Promise<EvaluationView>) => useMutation({ mutationFn: fn, onSuccess: invalidate });

  const evaluations = useQuery({ queryKey: key, queryFn: () => client.listEvaluations.query({ matterId }) });
  const propose = m((v: { kind: EvaluationKind; summary: string }) => client.propose.mutate({ matterId, kind: v.kind, summary: v.summary }));
  const startReed = m((v: Id) => client.startReed.mutate(v));
  const skipReed = m((v: Id) => client.skipReed.mutate(v));
  const completeReed = m((v: IdNote) => client.completeReed.mutate({ workflowId: v.workflowId, ...(v.note !== undefined ? { note: v.note } : {}) }));
  const determineNoMoreData = m((v: IdNote) => client.determineNoMoreData.mutate({ workflowId: v.workflowId, ...(v.note !== undefined ? { note: v.note } : {}) }));
  const consentGranted = m((v: Id) => client.consentGranted.mutate(v));
  const consentRefused = m((v: Id) => client.consentRefused.mutate(v));
  const submitReport = m((v: { workflowId: string; summary?: string }) => client.submitReport.mutate({ workflowId: v.workflowId, ...(v.summary !== undefined ? { summary: v.summary } : {}) }));
  const handOff = m((v: Id) => client.handOffToEligibility.mutate({ workflowId: v.workflowId, eligibilityWorkflowId: crypto.randomUUID() }));
  const withdraw = m((v: Id) => client.withdraw.mutate(v));

  useEffect(() => events.subscribe(EVALUATION_TOPIC, invalidate), [events, queryClient]);

  const canManage = principal.kind === "case_manager" || principal.kind === "administrator";
  const canReport = canManage || principal.kind === "evaluator";
  return { evaluations, propose, startReed, skipReed, completeReed, determineNoMoreData, consentGranted, consentRefused, submitReport, handOff, withdraw, canManage, canReport };
}

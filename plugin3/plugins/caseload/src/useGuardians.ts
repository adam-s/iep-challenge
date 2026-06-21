/**
 * useGuardians — data-access for a matter's family (the GUARDIAN_OF edges + their
 * relationship). Loads the roster via React Query and exposes add / update
 * (relationship) / remove mutations that invalidate it on success. The server is
 * the authoritative gate (matter-read on the list, collaboratorGrantPolicy on the
 * mutations); this hook just drives the typed tRPC client.
 */
import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { useApi, useIdentity } from "@keystone/frontend-plugin-api";
import type { GuardianFieldsInput, GuardianRelationship, GuardianView } from "@keystone/plugin-caseload-common";
import { caseloadApiRef } from "./api.js";

export interface UseGuardians {
  readonly guardians: UseQueryResult<readonly GuardianView[]>;
  readonly add: UseMutationResult<readonly GuardianView[], Error, GuardianFieldsInput>;
  readonly update: UseMutationResult<readonly GuardianView[], Error, { readonly personId: string; readonly relationship: GuardianRelationship }>;
  readonly remove: UseMutationResult<readonly GuardianView[], Error, { readonly personId: string }>;
}

export function useGuardians(matterId: string): UseGuardians {
  const client = useApi(caseloadApiRef);
  const principal = useIdentity();
  const queryClient = useQueryClient();
  const key = ["caseload", "guardians", matterId, principal.id] as const;
  const refresh = (): void => void queryClient.invalidateQueries({ queryKey: key });

  const guardians = useQuery({ queryKey: key, queryFn: () => client.listGuardians.query({ matterId }) });
  const add = useMutation({ mutationFn: (input: GuardianFieldsInput) => client.addGuardian.mutate({ matterId, ...input }), onSuccess: refresh });
  const update = useMutation({
    mutationFn: (args: { readonly personId: string; readonly relationship: GuardianRelationship }) =>
      client.updateGuardianRelationship.mutate({ matterId, personId: args.personId, relationship: args.relationship }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (args: { readonly personId: string }) => client.removeGuardian.mutate({ matterId, personId: args.personId }),
    onSuccess: refresh,
  });

  return { guardians, add, update, remove };
}

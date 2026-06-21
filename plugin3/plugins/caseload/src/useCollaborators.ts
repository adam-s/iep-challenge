/**
 * useCollaborators — data-access for a matter's collaborator team (the directory
 * edges pointing at the matter). Loads the roster via React Query and exposes
 * `add` / `remove` mutations that invalidate it on success. The server is the
 * authoritative gate (grant policy on add/remove, matter-read on the list); this
 * hook just drives the typed tRPC client.
 */
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useApi, useIdentity } from "@keystone/frontend-plugin-api";
import type { CollaboratorView } from "@keystone/plugin-caseload-common";
import { caseloadApiRef } from "./api.js";

export interface AddCollaboratorArgs {
  readonly personId: string;
  readonly kind: string;
}
export interface RemoveCollaboratorArgs {
  readonly personId: string;
  readonly predicate: string;
}

export interface UseCollaborators {
  readonly collaborators: UseQueryResult<readonly CollaboratorView[]>;
  readonly add: UseMutationResult<readonly CollaboratorView[], Error, AddCollaboratorArgs>;
  readonly remove: UseMutationResult<readonly CollaboratorView[], Error, RemoveCollaboratorArgs>;
}

export function useCollaborators(matterId: string): UseCollaborators {
  const client = useApi(caseloadApiRef);
  const principal = useIdentity();
  const queryClient = useQueryClient();
  const key = ["caseload", "collaborators", matterId, principal.id] as const;
  const refresh = (): void => void queryClient.invalidateQueries({ queryKey: key });

  const collaborators = useQuery({
    queryKey: key,
    queryFn: () => client.listCollaborators.query({ matterId }),
  });
  const add = useMutation({
    mutationFn: (args: AddCollaboratorArgs) => client.addCollaborator.mutate({ matterId, personId: args.personId, kind: args.kind }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (args: RemoveCollaboratorArgs) => client.removeCollaborator.mutate({ matterId, personId: args.personId, predicate: args.predicate }),
    onSuccess: refresh,
  });

  return { collaborators, add, remove };
}

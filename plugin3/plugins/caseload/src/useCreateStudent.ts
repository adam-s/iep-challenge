/**
 * useCreateStudent — data-access for opening a new case. Drives the typed tRPC
 * `createStudent` mutation. On success it (1) optimistically seeds the new student
 * into the active persona's caseload cache so the detail page can resolve the name
 * IMMEDIATELY (no "Student" flash before the refetch lands), then (2) invalidates
 * the list so the authoritative row + its status cells replace the stub. The
 * server is the gate (matterCreatePolicy); this hook just wires the mutation.
 */
import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { useApi, useIdentity } from "@keystone/frontend-plugin-api";
import type { CaseloadRow, CreateStudentInput, CreateStudentResult } from "@keystone/plugin-caseload-common";
import { caseloadApiRef } from "./api.js";
import { caseloadQueryKey } from "./useCaseload.js";

export interface UseCreateStudent {
  readonly create: UseMutationResult<CreateStudentResult, Error, CreateStudentInput>;
}

export function useCreateStudent(): UseCreateStudent {
  const client = useApi(caseloadApiRef);
  const principal = useIdentity();
  const queryClient = useQueryClient();
  const key = caseloadQueryKey(principal.id);

  const create = useMutation({
    mutationFn: (input: CreateStudentInput) => client.createStudent.mutate(input),
    onSuccess: ({ matterId }, input) => {
      // Optimistic stub (name only; cells fill on refetch) so navigation lands on a
      // named header. Skipped if the list isn't cached yet — the refetch covers it.
      queryClient.setQueryData<readonly CaseloadRow[]>(key, (prev) =>
        prev === undefined ? prev : [...prev, { matterId, studentName: input.name, cells: {} }],
      );
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });

  return { create };
}

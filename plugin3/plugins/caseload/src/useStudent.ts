/**
 * useStudent — data-access for the student's identity + demographics (the Detail
 * tab). Loads via React Query and exposes an `update` mutation (demographics patch)
 * that invalidates on success. The server gates it (matter-read on the get,
 * collaboratorGrantPolicy on the update); this hook just drives the typed client.
 */
import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { useApi, useIdentity } from "@keystone/frontend-plugin-api";
import type { StudentDetailView, UpdateStudentInput } from "@keystone/plugin-caseload-common";
import { caseloadApiRef } from "./api.js";

/** The demographics patch (everything but the matterId, which the hook supplies). */
export type StudentPatch = Omit<UpdateStudentInput, "matterId">;

export interface UseStudent {
  readonly student: UseQueryResult<StudentDetailView>;
  readonly update: UseMutationResult<StudentDetailView, Error, StudentPatch>;
}

export function useStudent(matterId: string): UseStudent {
  const client = useApi(caseloadApiRef);
  const principal = useIdentity();
  const queryClient = useQueryClient();
  const key = ["caseload", "student", matterId, principal.id] as const;

  const student = useQuery({ queryKey: key, queryFn: () => client.getStudent.query({ matterId }) });
  const update = useMutation({
    mutationFn: (patch: StudentPatch) => client.updateStudent.mutate({ matterId, ...patch }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: key }),
  });

  return { student, update };
}

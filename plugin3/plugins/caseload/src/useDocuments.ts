/**
 * useDocuments — the matter's documents of record (the Files tab). A read; the
 * server lists the matter's documents, keeps only the documents of record, and
 * FERPA-gates each one per persona (so a family sees only post-share documents).
 */
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useApi, useIdentity } from "@keystone/frontend-plugin-api";
import type { DocumentRecordView } from "@keystone/plugin-caseload-common";
import { caseloadApiRef } from "./api.js";

export function useDocuments(matterId: string): UseQueryResult<readonly DocumentRecordView[]> {
  const client = useApi(caseloadApiRef);
  const principal = useIdentity();
  return useQuery({
    queryKey: ["caseload", "documents", matterId, principal.id],
    queryFn: () => client.documents.query({ matterId }),
  });
}

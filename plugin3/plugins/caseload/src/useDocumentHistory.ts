/**
 * useDocumentHistory — one document's version history (the per-document History
 * view). A read; the server returns the append-only content-revision chain,
 * oldest-first, FERPA-gated on the document itself (same gate as the list). The
 * query is keyed by document + persona; mount it only when a row is expanded so a
 * history isn't fetched for every row at once.
 */
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useApi, useIdentity } from "@keystone/frontend-plugin-api";
import type { DocumentVersionView } from "@keystone/plugin-caseload-common";
import { caseloadApiRef } from "./api.js";

export function useDocumentHistory(documentId: string): UseQueryResult<readonly DocumentVersionView[]> {
  const client = useApi(caseloadApiRef);
  const principal = useIdentity();
  return useQuery({
    queryKey: ["caseload", "documentHistory", documentId, principal.id],
    queryFn: () => client.documentHistory.query({ documentId }),
  });
}

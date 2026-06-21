/**
 * useDocumentDiff — one version's redline against its predecessor (the "what
 * changed" for a History entry). A read; the server computes the diff from the two
 * committed snapshots, FERPA-gated on the document (same gate as the history). Only
 * fetched when a version is expanded, so opening the History doesn't diff every
 * entry. `enabled` lets the caller defer the query until the row is opened.
 */
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useApi, useIdentity } from "@keystone/frontend-plugin-api";
import type { DocumentDiffView } from "@keystone/plugin-caseload-common";
import { caseloadApiRef } from "./api.js";

export function useDocumentDiff(documentId: string, versionN: number, enabled: boolean): UseQueryResult<DocumentDiffView> {
  const client = useApi(caseloadApiRef);
  const principal = useIdentity();
  return useQuery({
    queryKey: ["caseload", "documentDiff", documentId, versionN, principal.id],
    queryFn: () => client.documentDiff.query({ documentId, versionN }),
    enabled,
  });
}

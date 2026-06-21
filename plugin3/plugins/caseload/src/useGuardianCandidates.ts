/**
 * useGuardianCandidates — the existing family people a case can attach as a
 * guardian (the intake typeahead's options). Server-gated to matterCreatePolicy
 * (admin | case manager), the same staff who see the New-student button. Returns
 * [] while loading so the Combobox just shows the create-new path until they land.
 */
import { useQuery } from "@tanstack/react-query";
import { useApi } from "@keystone/frontend-plugin-api";
import type { GuardianCandidate } from "@keystone/plugin-caseload-common";
import { caseloadApiRef } from "./api.js";

export function useGuardianCandidates(): readonly GuardianCandidate[] {
  const client = useApi(caseloadApiRef);
  const query = useQuery({
    queryKey: ["caseload", "guardianCandidates"],
    queryFn: () => client.listGuardianCandidates.query(),
  });
  return query.data ?? [];
}

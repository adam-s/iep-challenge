import type { Database } from "@iep/data";
import type { ActingPersona } from "@iep/domain/rights";
import type { Services } from "../../composition";

// Shared visibility check for IEP-version-scoped mutations that DON'T
// require the version to be mutable. (Compare with assertVersionMutable
// in version-mutable.ts, which adds the superseded/archived refusal.)

type Need = Pick<Services, "rights">;

export async function assertCanSeeIepVersion(
  tx: Database,
  services: Need,
  persona: ActingPersona,
  iepVersionId: string,
): Promise<void> {
  if (persona.kind === "administrator") return;
  const edges = await services.rights.loadActiveEdges(tx);
  if (!services.rights.canSeeIepVersion(persona, edges, iepVersionId)) {
    throw new Error("forbidden");
  }
}

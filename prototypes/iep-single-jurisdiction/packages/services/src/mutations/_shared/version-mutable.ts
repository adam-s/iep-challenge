import type { Database } from "@iep/data";
import type { ActingPersona } from "@iep/domain/rights";
import type { Services } from "../../composition";

// Shared precondition for mutations that write to an IEP version. Used
// by supports / goals on actions that should refuse to write on a
// superseded/archived version (the amendment path is the right escape
// hatch for substantive changes on a live IEP).

const IMMUTABLE_APPROVAL_STATES = new Set(["superseded", "archived"]);

type VersionMutableServices = Pick<Services, "ieps" | "rights">;

export async function assertVersionMutable(
  tx: Database,
  services: VersionMutableServices,
  persona: ActingPersona,
  iepVersionId: string,
): Promise<void> {
  const version = await services.ieps.getVersion(tx, iepVersionId);
  if (!version) throw new Error("version not found");
  if (IMMUTABLE_APPROVAL_STATES.has(version.approvalState)) {
    throw new Error("this version is no longer mutable; amend the active version");
  }
  if (persona.kind !== "administrator") {
    const edges = await services.rights.loadActiveEdges(tx);
    if (!services.rights.canSeeIepVersion(persona, edges, version.id)) {
      throw new Error("forbidden");
    }
  }
}

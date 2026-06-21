import type { Database } from "@iep/data";
import type { ActingPersona } from "@iep/domain/rights";
import type { Services } from "../../composition";

// Shared student-visibility gate for evaluations + REED + assessment
// mutations. canSeeStudent applies to the evaluation's student.

type Need = Pick<Services, "rights">;

export async function assertCanSeeStudent(
  tx: Database,
  services: Need,
  persona: ActingPersona,
  studentId: string,
): Promise<void> {
  if (persona.kind === "administrator") return;
  const edges = await services.rights.loadActiveEdges(tx);
  if (!services.rights.canSeeStudent(persona, edges, studentId)) {
    throw new Error("forbidden");
  }
}

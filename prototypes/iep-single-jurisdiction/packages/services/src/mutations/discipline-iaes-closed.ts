import { disciplineCloseIaesSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

type Need = Pick<Services, "db" | "audit" | "discipline" | "rights">;
type Out = {
  iaesId: string;
  studentId: string;
  actualEndDate: string;
  before: unknown;
  after: unknown;
};

export const disciplineIaesClosedMutation: MutationDefinition<
  typeof disciplineCloseIaesSchema,
  Out,
  Need
> = {
  name: "discipline.iaes_closed",
  schema: disciplineCloseIaesSchema,
  policy: ["case_manager", "administrator"],
  mutate: async (tx, services, input, persona) => {
    const placement = await services.discipline.getIaesPlacement(tx, input.iaesId);
    if (!placement) throw new Error("IAES placement not found");
    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, placement.studentId)) {
        throw new Error("forbidden");
      }
    }
    // Conditional close — only writes when actualEndDate is null.
    const after = await services.discipline.closeOpenIaesPlacement(
      tx,
      placement.id,
      input.actualEndDate,
    );
    if (!after) throw new Error("placement was concurrently closed");
    return {
      iaesId: placement.id,
      studentId: placement.studentId,
      actualEndDate: input.actualEndDate,
      before: placement,
      after,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "discipline.iaes_closed",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: { iaesId: output.iaesId, actualEndDate: output.actualEndDate },
      before: output.before,
      after: output.after,
    },
  ],
};

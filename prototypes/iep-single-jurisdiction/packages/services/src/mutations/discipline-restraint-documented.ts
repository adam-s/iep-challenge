import { disciplineDocumentRestraintSchema } from "@iep/domain/forms";
import type { EmitAuditInput, NewRestraintIncident } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

type Need = Pick<Services, "db" | "audit" | "discipline" | "rights">;
type Out = {
  restraintId: string;
  studentId: string;
  parentNotifiedAt: Date | null | undefined;
  before: unknown;
  after: unknown;
};

export const disciplineRestraintDocumentedMutation: MutationDefinition<
  typeof disciplineDocumentRestraintSchema,
  Out,
  Need
> = {
  name: "discipline.restraint_documented",
  schema: disciplineDocumentRestraintSchema,
  policy: ["case_manager", "administrator"],
  mutate: async (tx, services, input, persona) => {
    const restraint = await services.discipline.getRestraint(tx, input.restraintId);
    if (!restraint) throw new Error("restraint not found");
    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, restraint.studentId)) {
        throw new Error("forbidden");
      }
    }
    const now = new Date();
    const patch: Partial<NewRestraintIncident> = {
      teaFormatDocumented: true,
      teaFormatDocumentedAt: now,
      documentedByPersonId: persona.personId,
    };
    if (!restraint.parentNotifiedAt && input.parentNotifiedAt) {
      patch.parentNotifiedAt = new Date(input.parentNotifiedAt);
    }
    // Conditional update — only writes when teaFormatDocumented is false.
    const after = await services.discipline.documentPendingRestraint(
      tx,
      restraint.id,
      patch,
    );
    if (!after) throw new Error("restraint was concurrently documented");
    return {
      restraintId: restraint.id,
      studentId: restraint.studentId,
      parentNotifiedAt: patch.parentNotifiedAt,
      before: restraint,
      after,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "discipline.restraint_documented",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: {
        restraintId: output.restraintId,
        parentNotifiedAt: output.parentNotifiedAt?.toISOString(),
      },
      before: output.before,
      after: output.after,
    },
  ],
};

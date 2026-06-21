import { disciplineCreateRestraintSchema } from "@iep/domain/forms";
import type { EmitAuditInput, NewRestraintIncident } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";
import { assertCanSeeStudent } from "./_shared/evaluation-rights";

type Need = Pick<Services, "db" | "audit" | "discipline" | "rights">;
type Out = {
  restraintId: string;
  studentId: string;
  occurredAt: Date;
  parentNotifiedAt: Date | null;
  restraint: unknown;
};

export const disciplineRestraintRecordedMutation: MutationDefinition<
  typeof disciplineCreateRestraintSchema,
  Out,
  Need
> = {
  name: "discipline.restraint_recorded",
  schema: disciplineCreateRestraintSchema,
  policy: ["case_manager", "administrator"],
  mutate: async (tx, services, input, persona) => {
    await assertCanSeeStudent(tx, services, persona, input.studentId);

    const occurredAt = new Date(input.occurredAt);
    const parentNotifiedAt = input.parentNotifiedAt
      ? new Date(input.parentNotifiedAt)
      : null;
    const insert: NewRestraintIncident = {
      studentId: input.studentId,
      occurredAt,
      description: input.description,
      parentNotifiedAt,
      appliedByPersonId: persona.personId,
    };
    const restraint = await services.discipline.createRestraint(tx, insert);
    return {
      restraintId: restraint.id,
      studentId: input.studentId,
      occurredAt,
      parentNotifiedAt,
      restraint,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "discipline.restraint_recorded",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: {
        restraintId: output.restraintId,
        occurredAt: output.occurredAt.toISOString(),
        parentNotifiedAt: output.parentNotifiedAt?.toISOString(),
      },
      after: output.restraint,
    },
  ],
};

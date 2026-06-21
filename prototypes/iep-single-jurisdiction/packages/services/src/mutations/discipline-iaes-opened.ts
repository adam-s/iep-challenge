import { disciplineCreateIaesSchema } from "@iep/domain/forms";
import { defaultCalendarRegistry } from "@iep/domain/deadlines";
import { computeIaesEndDate } from "@iep/domain/discipline";
import type { EmitAuditInput, NewIaesPlacement } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";
import { assertCanSeeStudent } from "./_shared/evaluation-rights";

type Need = Pick<Services, "db" | "audit" | "discipline" | "rights">;
type Out = {
  iaesId: string;
  studentId: string;
  specialCircumstance: string;
  startDate: string;
  endDate: string;
  placement: unknown;
};

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export const disciplineIaesOpenedMutation: MutationDefinition<
  typeof disciplineCreateIaesSchema,
  Out,
  Need
> = {
  name: "discipline.iaes_opened",
  schema: disciplineCreateIaesSchema,
  policy: ["case_manager", "administrator"],
  mutate: async (tx, services, input, persona) => {
    await assertCanSeeStudent(tx, services, persona, input.studentId);

    const startDate = new Date(`${input.startDate}T00:00:00Z`);
    const endDate = computeIaesEndDate(startDate, defaultCalendarRegistry());

    const insert: NewIaesPlacement = {
      studentId: input.studentId,
      specialCircumstance: input.specialCircumstance,
      startDate: input.startDate,
      endDate: isoDate(endDate),
    };
    const placement = await services.discipline.createIaesPlacement(tx, insert);
    return {
      iaesId: placement.id,
      studentId: input.studentId,
      specialCircumstance: input.specialCircumstance,
      startDate: input.startDate,
      endDate: isoDate(endDate),
      placement,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "discipline.iaes_opened",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: {
        iaesId: output.iaesId,
        specialCircumstance: output.specialCircumstance,
        startDate: output.startDate,
        endDate: output.endDate,
      },
      after: output.placement,
    },
  ],
};

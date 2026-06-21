import { evaluationCreateSchema } from "@iep/domain/forms";
import { addSchoolDays, defaultCalendarRegistry } from "@iep/domain/deadlines";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";
import { assertCanSeeStudent } from "./_shared/evaluation-rights";

const FIE_SCHOOL_DAYS = 45;

type Need = Pick<Services, "db" | "audit" | "evaluations" | "rights">;
type Out = { id: string; studentId: string; row: unknown; evaluationType: string };

function computeReportDueAt(consentReceivedAt: string): string {
  const anchor = new Date(`${consentReceivedAt}T00:00:00Z`);
  const due = addSchoolDays(anchor, FIE_SCHOOL_DAYS, defaultCalendarRegistry());
  return due.toISOString().slice(0, 10);
}

export const evaluationCreatedMutation: MutationDefinition<
  typeof evaluationCreateSchema,
  Out,
  Need
> = {
  name: "evaluation.created",
  schema: evaluationCreateSchema,
  policy: ["case_manager", "administrator"],
  mutate: async (tx, services, input, persona) => {
    await assertCanSeeStudent(tx, services, persona, input.studentId);

    // Pre-compute the 45-school-day FIE deadline when we have a consent
    // date. Reevaluation + §504 evals run different clocks.
    const consent = input.consentReceivedAt ?? null;
    const reportDueAt =
      consent && input.evaluationType === "initial_fie"
        ? computeReportDueAt(consent)
        : null;
    const row = await services.evaluations.create(tx, {
      studentId: input.studentId,
      evaluationType: input.evaluationType,
      state: "consent_pending",
      consentReceivedAt: consent,
      reportDueAt,
    });
    return {
      id: row.id,
      studentId: input.studentId,
      row,
      evaluationType: input.evaluationType,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "evaluation.created",
      resourceKind: "evidence",
      resourceId: output.id,
      metadata: {
        studentId: output.studentId,
        evaluationType: output.evaluationType,
      },
      after: output.row,
    },
  ],
};

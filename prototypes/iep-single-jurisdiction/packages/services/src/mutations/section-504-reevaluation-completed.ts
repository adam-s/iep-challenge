import { section504ReevaluationCompletedSchema } from "@iep/domain/forms";
import { nextReevaluationDate } from "@iep/domain/section504";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition, Result } from "../types";

// OBL-065 §104.35(d) — record a completed §504 reevaluation. Rolls
// `nextReevaluationDueAt` forward by cadenceYears (3 by default) from
// the completion date and emits an audit row.

type Section504ReevalServices = Pick<
  Services,
  "db" | "audit" | "section504"
>;

type Section504ReevalOutput = {
  planId: string;
  studentId: string;
  completedAt: string;
  nextReevaluationDueAt: string;
};

export const section504ReevaluationCompletedMutation: MutationDefinition<
  typeof section504ReevaluationCompletedSchema,
  Section504ReevalOutput,
  Section504ReevalServices
> = {
  name: "section_504.plan.reevaluation_completed",
  schema: section504ReevaluationCompletedSchema,
  policy: ["administrator"],

  validate: (): Result<void> => ({ ok: true, data: undefined }),

  mutate: async (tx, services, input) => {
    const plan = await services.section504.get(tx, input.planId);
    if (!plan) throw new Error("§504 plan not found.");

    const next = nextReevaluationDate({
      effectiveAt: input.completedAt,
      cadenceYears: input.cadenceYears,
    });
    const updated = await services.section504.reschedule(tx, {
      planId: input.planId,
      nextReevaluationDueAt: next,
    });
    if (!updated) throw new Error("§504 plan disappeared mid-update.");

    return {
      planId: input.planId,
      studentId: plan.studentId,
      completedAt: input.completedAt,
      nextReevaluationDueAt: next,
    };
  },

  audit: (output, input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "section_504.plan.reevaluation_completed",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: {
        planId: output.planId,
        completedAt: output.completedAt,
        nextReevaluationDueAt: output.nextReevaluationDueAt,
        cadenceYears: input.cadenceYears,
        ...(input.notes ? { notes: input.notes } : {}),
      },
      after: { nextReevaluationDueAt: output.nextReevaluationDueAt },
    },
  ],
};

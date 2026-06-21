import { section504AnnualReviewCompletedSchema } from "@iep/domain/forms";
import { nextAnnualReviewDate } from "@iep/domain/section504";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition, Result } from "../types";

// OBL-067 (district practice) — record a completed §504 annual review.
// Rolls `nextAnnualReviewAt` forward 365 calendar days from the
// completion date and emits an audit row.

type Section504AnnualServices = Pick<
  Services,
  "db" | "audit" | "section504"
>;

type Section504AnnualOutput = {
  planId: string;
  studentId: string;
  completedAt: string;
  nextAnnualReviewAt: string;
};

export const section504AnnualReviewCompletedMutation: MutationDefinition<
  typeof section504AnnualReviewCompletedSchema,
  Section504AnnualOutput,
  Section504AnnualServices
> = {
  name: "section_504.plan.annual_review_completed",
  schema: section504AnnualReviewCompletedSchema,
  policy: ["administrator"],

  validate: (): Result<void> => ({ ok: true, data: undefined }),

  mutate: async (tx, services, input) => {
    const plan = await services.section504.get(tx, input.planId);
    if (!plan) throw new Error("§504 plan not found.");

    const next = nextAnnualReviewDate({ effectiveAt: input.completedAt });
    const updated = await services.section504.reschedule(tx, {
      planId: input.planId,
      nextAnnualReviewAt: next,
    });
    if (!updated) throw new Error("§504 plan disappeared mid-update.");

    return {
      planId: input.planId,
      studentId: plan.studentId,
      completedAt: input.completedAt,
      nextAnnualReviewAt: next,
    };
  },

  audit: (output, input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "section_504.plan.annual_review_completed",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: {
        planId: output.planId,
        completedAt: output.completedAt,
        nextAnnualReviewAt: output.nextAnnualReviewAt,
        ...(input.notes ? { notes: input.notes } : {}),
      },
      after: { nextAnnualReviewAt: output.nextAnnualReviewAt },
    },
  ],
};

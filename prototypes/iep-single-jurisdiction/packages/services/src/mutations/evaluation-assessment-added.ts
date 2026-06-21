import { evaluationAddAssessmentSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";
import { assertCanSeeStudent } from "./_shared/evaluation-rights";

type Need = Pick<Services, "db" | "audit" | "evaluations" | "rights">;
type Out = {
  evaluationId: string;
  studentId: string;
  kind: string;
  instrument: string;
  before: unknown;
  after: unknown;
};

export const evaluationAssessmentAddedMutation: MutationDefinition<
  typeof evaluationAddAssessmentSchema,
  Out,
  Need
> = {
  name: "evaluation.assessment_added",
  schema: evaluationAddAssessmentSchema,
  policy: ["case_manager", "administrator"],
  mutate: async (tx, services, input, persona) => {
    const evalRow = await services.evaluations.get(tx, input.evaluationId);
    if (!evalRow) throw new Error("evaluation not found");
    if (
      evalRow.state === "report_finalized" ||
      evalRow.state === "eligibility_determined"
    ) {
      throw new Error(
        "Assessments can't be added after the evaluation report is finalized — start a new evaluation.",
      );
    }
    await assertCanSeeStudent(tx, services, persona, evalRow.studentId);

    const existing = Array.isArray(evalRow.assessmentsConducted)
      ? evalRow.assessmentsConducted
      : [];
    const nextAssessments = [
      ...existing,
      {
        kind: input.kind,
        instrument: input.instrument,
        conductedAt: input.conductedAt,
      },
    ];
    const after = await services.evaluations.update(tx, evalRow.id, {
      assessmentsConducted: nextAssessments,
    });
    if (!after) throw new Error("evaluation vanished mid-update");

    return {
      evaluationId: evalRow.id,
      studentId: evalRow.studentId,
      kind: input.kind,
      instrument: input.instrument,
      before: evalRow,
      after,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "evaluation.assessment_added",
      resourceKind: "evidence",
      resourceId: output.evaluationId,
      metadata: {
        studentId: output.studentId,
        kind: output.kind,
        instrument: output.instrument,
      },
      before: output.before,
      after: output.after,
    },
  ],
};

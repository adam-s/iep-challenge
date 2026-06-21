import { progressLogInteractionSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";
import { assertVersionMutable } from "./_shared/version-mutable";

type ProgressInteractionServices = Pick<
  Services,
  "db" | "audit" | "ieps" | "rights" | "interactions"
>;

type ProgressInteractionOutput = {
  iepVersionId: string;
  goalId: string;
  studentId: string;
  row: unknown;
};

export const progressInteractionLoggedMutation: MutationDefinition<
  typeof progressLogInteractionSchema,
  ProgressInteractionOutput,
  ProgressInteractionServices
> = {
  name: "progress.interaction_logged",
  schema: progressLogInteractionSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    await assertVersionMutable(tx, services, persona, input.iepVersionId);
    const version = await services.ieps.getVersion(tx, input.iepVersionId);
    if (!version) throw new Error("version_not_found");
    const iep = await services.ieps.getIep(tx, version.iepId);
    if (!iep) throw new Error("iep_missing");
    const goal = await services.ieps.getGoal(tx, input.goalId);
    if (!goal || goal.iepVersionId !== version.id) {
      throw new Error("goal_not_on_version");
    }

    // After zod trim, all-whitespace lands as "". Re-normalize to null.
    const setting = input.setting && input.setting.length > 0 ? input.setting : null;
    const notes = input.notes && input.notes.length > 0 ? input.notes : null;

    const row = await services.interactions.create(tx, {
      studentId: iep.studentId,
      goalId: input.goalId,
      capturedByPersonId: persona.personId,
      promptLevel: input.promptLevel,
      resultValue:
        input.resultValue !== undefined ? input.resultValue.toFixed(2) : null,
      durationMinutes: input.durationMinutes ?? null,
      setting,
      notes,
      metadata: {},
    });
    return {
      iepVersionId: input.iepVersionId,
      goalId: input.goalId,
      studentId: iep.studentId,
      row,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "progress.interaction_logged",
      resourceKind: "goal",
      resourceId: output.goalId,
      aggregateKind: "iep_version",
      aggregateId: output.iepVersionId,
      after: output.row,
      metadata: { studentId: output.studentId },
    },
  ],
};

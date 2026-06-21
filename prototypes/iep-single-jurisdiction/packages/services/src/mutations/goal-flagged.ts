import { progressFlagGoalSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";
import { assertVersionMutable } from "./_shared/version-mutable";

// Toggle the "needs revision at next ARD" flag on a goal. `clear="1"`
// in the form payload means we're clearing the flag; otherwise we're
// setting it with the optional reason.

type GoalFlaggedServices = Pick<Services, "db" | "audit" | "ieps" | "rights">;

type GoalFlaggedOutput = {
  iepVersionId: string;
  goalId: string;
  clearing: boolean;
  reason: string;
  before: unknown;
  after: unknown;
};

export const goalFlaggedMutation: MutationDefinition<
  typeof progressFlagGoalSchema,
  GoalFlaggedOutput,
  GoalFlaggedServices
> = {
  name: "goal.flagged_for_revision",
  schema: progressFlagGoalSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    await assertVersionMutable(tx, services, persona, input.iepVersionId);
    const version = await services.ieps.getVersion(tx, input.iepVersionId);
    if (!version) throw new Error("version_not_found");
    const goal = await services.ieps.getGoal(tx, input.goalId);
    if (!goal || goal.iepVersionId !== version.id) {
      throw new Error("goal_not_on_version");
    }
    const clearing = input.clear === "1";
    const reason = input.reason ?? "";
    const after = await services.ieps.flagGoalForRevision(
      tx,
      input.goalId,
      clearing ? null : reason,
    );
    return {
      iepVersionId: input.iepVersionId,
      goalId: input.goalId,
      clearing,
      reason,
      before: goal,
      after,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: output.clearing ? "goal.flag_cleared" : "goal.flagged_for_revision",
      resourceKind: "goal",
      resourceId: output.goalId,
      aggregateKind: "iep_version",
      aggregateId: output.iepVersionId,
      before: output.before,
      after: output.after,
      metadata: output.clearing ? {} : { reason: output.reason },
    },
  ],
};

import { goalUpdateSchema, type GoalUpdateInput } from "@iep/domain/forms";
import { DEBUG } from "@iep/domain";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

type GoalUpdatedServices = Pick<
  Services,
  "db" | "audit" | "ieps" | "rights" | "directory" | "messages"
>;

type GoalUpdatedOutput = {
  goalId: string;
  iepVersionId: string;
  ownerChanged: { from: string; to: string } | null;
  before: unknown;
  after: unknown;
};

function buildMetadata(input: Pick<GoalUpdateInput, "timeframe" | "conditions" | "behavior" | "criterion">) {
  return {
    fields: {
      ...(input.timeframe ? { timeframe: input.timeframe } : {}),
      ...(input.conditions ? { conditions: input.conditions } : {}),
      ...(input.behavior ? { behavior: input.behavior } : {}),
      ...(input.criterion ? { criterion: input.criterion } : {}),
    },
  };
}

export const goalUpdatedMutation: MutationDefinition<
  typeof goalUpdateSchema,
  GoalUpdatedOutput,
  GoalUpdatedServices
> = {
  name: "goal.updated",
  schema: goalUpdateSchema,
  policy: [],

  mutate: async (tx, services, input, persona) => {
    const edges = await services.rights.loadActiveEdges(tx);
    const decision = services.rights.canPerform(
      persona,
      { kind: "goal.update", goalId: input.goalId },
      { edges },
    );
    if (!decision.ok) throw new Error(decision.reason);

    const existing = await services.ieps.getGoal(tx, input.goalId);
    if (!existing) throw new Error("goal not found");

    const newOwnerId = input.ownerId; // null = no change
    const oldOwnerId = existing.ownerId;
    const ownerChanged = newOwnerId !== null && newOwnerId !== oldOwnerId;

    if (ownerChanged) {
      const found = await services.directory.listUsersById(tx, [newOwnerId]);
      if (found.length === 0) throw new Error("owner not found");
    }

    const result = await services.ieps.updateGoal(
      tx,
      input.goalId,
      {
        domain: input.domain,
        statement: input.statement,
        baseline: input.baseline,
        target: input.target,
        measurementMethod: input.measurementMethod,
        reportingCadence: input.reportingCadence,
        ...(newOwnerId ? { ownerKind: "person" as const, ownerId: newOwnerId } : {}),
        metadata: buildMetadata(input),
      },
      new Date(input.expectedUpdatedAt),
    );
    if (!result.ok) {
      throw new Error(
        result.reason === "stale" ? "stale; reload and retry" : "goal not found",
      );
    }

    // Maintain RESPONSIBLE_FOR — end-date old edge, insert new one.
    if (ownerChanged && oldOwnerId) {
      await services.rights.endResponsibleForGoalEdge(
        tx,
        oldOwnerId,
        input.goalId,
      );
      await services.rights.insertEdge(tx, {
        predicate: "RESPONSIBLE_FOR",
        subjectKind: "person",
        subjectId: newOwnerId,
        objectKind: "goal",
        objectId: input.goalId,
        startAt: new Date(),
      });

      // Best-effort reconcile of the plan_team thread's materialized
      // audience — the prior owner loses `responsible_for` (and is
      // removed unless they hold another basis on the team); the new
      // owner gains it. Failures log but never roll back the owner
      // change; the projection is recoverable from the live graph.
      try {
        const delta = await services.messages.reconcileAfterEdgeChange(tx, {
          iepVersionId: existing.iepVersionId,
        });
        DEBUG(
          "services.messages.reconcile",
          "goal.updated plan_team audience reconciled",
          () => ({
            iepVersionId: existing.iepVersionId,
            goalId: input.goalId,
            ownerChange: { from: oldOwnerId, to: newOwnerId },
            ...delta,
          }),
        );
      } catch (err) {
        DEBUG(
          "services.messages.reconcile",
          "goal.updated plan_team reconcile failed",
          () => ({
            iepVersionId: existing.iepVersionId,
            goalId: input.goalId,
            err: (err as Error).message,
          }),
        );
      }
    }

    return {
      goalId: input.goalId,
      iepVersionId: existing.iepVersionId,
      ownerChanged:
        ownerChanged && oldOwnerId
          ? { from: oldOwnerId, to: newOwnerId }
          : null,
      before: existing,
      after: result.goal,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "goal.updated",
      resourceKind: "goal",
      resourceId: output.goalId,
      aggregateKind: "iep_version",
      aggregateId: output.iepVersionId,
      before: output.before,
      after: output.after,
      metadata: {
        ...(output.ownerChanged ? { ownerChanged: output.ownerChanged } : {}),
      },
    },
  ],
};

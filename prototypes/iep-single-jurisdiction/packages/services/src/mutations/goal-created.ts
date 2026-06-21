import { goalCreateSchema, type GoalCreateInput } from "@iep/domain/forms";
import { DEBUG } from "@iep/domain";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

type GoalCreatedServices = Pick<
  Services,
  "db" | "audit" | "ieps" | "rights" | "directory" | "messages"
>;

type GoalCreatedOutput = {
  goalId: string;
  iepVersionId: string;
  domain: string;
  ownerId: string;
  goal: unknown;
};

function buildMetadata(input: Pick<GoalCreateInput, "timeframe" | "conditions" | "behavior" | "criterion">) {
  return {
    fields: {
      ...(input.timeframe ? { timeframe: input.timeframe } : {}),
      ...(input.conditions ? { conditions: input.conditions } : {}),
      ...(input.behavior ? { behavior: input.behavior } : {}),
      ...(input.criterion ? { criterion: input.criterion } : {}),
    },
  };
}

export const goalCreatedMutation: MutationDefinition<
  typeof goalCreateSchema,
  GoalCreatedOutput,
  GoalCreatedServices
> = {
  name: "goal.created",
  schema: goalCreateSchema,
  policy: [],

  mutate: async (tx, services, input, persona) => {
    const edges = await services.rights.loadActiveEdges(tx);
    const decision = services.rights.canPerform(
      persona,
      { kind: "goal.create", iepVersionId: input.iepVersionId },
      { edges },
    );
    if (!decision.ok) throw new Error(decision.reason);

    const ownerId = input.ownerId ?? persona.personId;

    // goals.ownerId has no FK to users — a forged UUID would silently
    // succeed and create a RESPONSIBLE_FOR edge pointing at a ghost.
    if (input.ownerId) {
      const found = await services.directory.listUsersById(tx, [input.ownerId]);
      if (found.length === 0) throw new Error("owner not found");
    }

    const goal = await services.ieps.createGoal(tx, {
      iepVersionId: input.iepVersionId,
      domain: input.domain,
      statement: input.statement,
      baseline: input.baseline,
      target: input.target,
      measurementMethod: input.measurementMethod,
      reportingCadence: input.reportingCadence,
      ownerKind: "person",
      ownerId,
      metadata: buildMetadata(input),
    });

    // CONTAINS so resolveStudentForGoal can walk back to the student.
    // RESPONSIBLE_FOR for the owner — measurement.create reads it.
    await services.rights.insertEdges(tx, [
      {
        predicate: "CONTAINS",
        subjectKind: "iep_version",
        subjectId: input.iepVersionId,
        objectKind: "goal",
        objectId: goal.id,
      },
      {
        predicate: "RESPONSIBLE_FOR",
        subjectKind: "person",
        subjectId: ownerId,
        objectKind: "goal",
        objectId: goal.id,
      },
    ]);

    // Best-effort reconcile of the plan_team thread's materialized
    // audience — the new RESPONSIBLE_FOR edge adds the owner to the
    // plan_team via the `responsible_for` basis. Failures are logged
    // but never roll back the goal write (the projection can be
    // re-derived from the live graph at any time).
    try {
      const delta = await services.messages.reconcileAfterEdgeChange(tx, {
        iepVersionId: input.iepVersionId,
      });
      DEBUG(
        "services.messages.reconcile",
        "goal.created plan_team audience reconciled",
        () => ({
          iepVersionId: input.iepVersionId,
          goalId: goal.id,
          ownerId,
          ...delta,
        }),
      );
    } catch (err) {
      DEBUG(
        "services.messages.reconcile",
        "goal.created plan_team reconcile failed",
        () => ({
          iepVersionId: input.iepVersionId,
          goalId: goal.id,
          err: (err as Error).message,
        }),
      );
    }

    return {
      goalId: goal.id,
      iepVersionId: input.iepVersionId,
      domain: goal.domain,
      ownerId,
      goal,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "goal.created",
      resourceKind: "goal",
      resourceId: output.goalId,
      aggregateKind: "iep_version",
      aggregateId: output.iepVersionId,
      after: output.goal,
      metadata: { domain: output.domain, ownerId: output.ownerId },
    },
  ],
};

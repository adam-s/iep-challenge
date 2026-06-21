import { observationLogSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Teacher (or case_manager/administrator) logs an A-B-C behavior
// observation against a student they have visibility on.

type ObservationLoggedServices = Pick<
  Services,
  "db" | "audit" | "observations" | "rights"
>;

type ObservationLoggedOutput = {
  observationId: string;
  studentId: string;
  occurredAt: Date;
};

export const observationLoggedMutation: MutationDefinition<
  typeof observationLogSchema,
  ObservationLoggedOutput,
  ObservationLoggedServices
> = {
  name: "observation.logged",
  schema: observationLogSchema,
  policy: ["teacher", "case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, input.studentId)) {
        throw new Error("You don't teach this student.");
      }
    }

    const row = await services.observations.create(tx, {
      studentId: input.studentId,
      authorPersonId: persona.personId,
      occurredAt: new Date(input.occurredAt),
      antecedent: input.antecedent,
      behavior: input.behavior,
      consequence: input.consequence,
      durationSeconds: input.durationSeconds,
      intensity: input.intensity,
    });
    return {
      observationId: row.id,
      studentId: input.studentId,
      occurredAt: row.occurredAt,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "observation.logged",
      resourceKind: "student",
      resourceId: output.studentId,
      after: { observationId: output.observationId, occurredAt: output.occurredAt },
      metadata: { observationId: output.observationId },
    },
  ],
};

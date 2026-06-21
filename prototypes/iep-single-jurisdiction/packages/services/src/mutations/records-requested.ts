import { recordsRequestSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Guardian files a records-access request (34 CFR §300.613, OBL-047).
// Scoped to a student the guardian GUARDIAN_OFs; the 45-day response
// window is stamped server-side at createRecordsRequest.

type RecordsRequestedServices = Pick<
  Services,
  "db" | "audit" | "recordsRequests" | "rights"
>;

type RecordsRequestedOutput = {
  id: string;
  studentId: string;
  scope: string;
};

export const recordsRequestedMutation: MutationDefinition<
  typeof recordsRequestSchema,
  RecordsRequestedOutput,
  RecordsRequestedServices
> = {
  name: "records.request_filed",
  schema: recordsRequestSchema,
  policy: ["guardian"],

  mutate: async (tx, services, input, persona) => {
    const edges = await services.rights.loadActiveEdges(tx);
    if (!services.rights.canSeeStudent(persona, edges, input.studentId)) {
      throw new Error("You don't have access to this student's records.");
    }

    const row = await services.recordsRequests.create(tx, {
      studentId: input.studentId,
      requestingPartyPersonId: persona.personId,
      status: "received",
      requestedRecords: {
        scope: input.scope,
        ...(input.description ? { description: input.description } : {}),
      },
    });
    return { id: row.id, studentId: input.studentId, scope: input.scope };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "records.request_filed",
      resourceKind: "student",
      resourceId: output.studentId,
      aggregateKind: "student",
      aggregateId: output.studentId,
      metadata: { recordsRequestId: output.id, scope: output.scope },
    },
  ],
};

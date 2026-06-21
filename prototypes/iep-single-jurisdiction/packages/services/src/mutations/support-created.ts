import { supportCreateSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";
import { assertVersionMutable } from "./_shared/version-mutable";

type SupportCreatedServices = Pick<Services, "db" | "audit" | "ieps" | "rights">;

type SupportCreatedOutput = {
  supportId: string;
  iepVersionId: string;
  row: unknown;
};

export const supportCreatedMutation: MutationDefinition<
  typeof supportCreateSchema,
  SupportCreatedOutput,
  SupportCreatedServices
> = {
  name: "support.created",
  schema: supportCreateSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    await assertVersionMutable(tx, services, persona, input.iepVersionId);
    const row = await services.ieps.createSupport(tx, {
      iepVersionId: input.iepVersionId,
      supportType: input.supportType,
      description: input.description,
      settingScope: input.settingScope ?? null,
      frequency: input.frequency ?? null,
      conditions: input.conditions ?? null,
    });
    return { supportId: row.id, iepVersionId: input.iepVersionId, row };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "support.created",
      resourceKind: "support",
      resourceId: output.supportId,
      aggregateKind: "iep_version",
      aggregateId: output.iepVersionId,
      after: output.row,
    },
  ],
};

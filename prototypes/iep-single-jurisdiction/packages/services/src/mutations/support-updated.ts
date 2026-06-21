import { supportUpdateSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";
import { assertVersionMutable } from "./_shared/version-mutable";

type SupportUpdatedServices = Pick<Services, "db" | "audit" | "ieps" | "rights">;

type SupportUpdatedOutput = {
  supportId: string;
  iepVersionId: string;
  before: unknown;
  after: unknown;
};

export const supportUpdatedMutation: MutationDefinition<
  typeof supportUpdateSchema,
  SupportUpdatedOutput,
  SupportUpdatedServices
> = {
  name: "support.updated",
  schema: supportUpdateSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    await assertVersionMutable(tx, services, persona, input.iepVersionId);
    const existing = await services.ieps.getSupport(tx, input.supportId);
    if (!existing || existing.iepVersionId !== input.iepVersionId) {
      throw new Error("support not found on this version");
    }
    const after = await services.ieps.updateSupport(tx, input.supportId, {
      supportType: input.supportType,
      description: input.description,
      settingScope: input.settingScope ?? null,
      frequency: input.frequency ?? null,
      conditions: input.conditions ?? null,
    });
    if (!after) throw new Error("support not found on this version");
    return {
      supportId: input.supportId,
      iepVersionId: input.iepVersionId,
      before: existing,
      after,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "support.updated",
      resourceKind: "support",
      resourceId: output.supportId,
      aggregateKind: "iep_version",
      aggregateId: output.iepVersionId,
      before: output.before,
      after: output.after,
    },
  ],
};

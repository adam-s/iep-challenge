import { supportDeleteSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";
import { assertVersionMutable } from "./_shared/version-mutable";

type SupportDeletedServices = Pick<Services, "db" | "audit" | "ieps" | "rights">;

type SupportDeletedOutput = {
  supportId: string;
  iepVersionId: string;
  before: unknown;
};

export const supportDeletedMutation: MutationDefinition<
  typeof supportDeleteSchema,
  SupportDeletedOutput,
  SupportDeletedServices
> = {
  name: "support.deleted",
  schema: supportDeleteSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    await assertVersionMutable(tx, services, persona, input.iepVersionId);
    const existing = await services.ieps.getSupport(tx, input.supportId);
    if (!existing || existing.iepVersionId !== input.iepVersionId) {
      throw new Error("support not found on this version");
    }
    await services.ieps.deleteSupport(tx, input.supportId);
    return {
      supportId: input.supportId,
      iepVersionId: input.iepVersionId,
      before: existing,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "support.deleted",
      resourceKind: "support",
      resourceId: output.supportId,
      aggregateKind: "iep_version",
      aggregateId: output.iepVersionId,
      before: output.before,
    },
  ],
};

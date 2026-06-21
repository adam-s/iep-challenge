import { section504SafeguardsRecordedSchema } from "@iep/domain/forms";
import type {
  Section504SafeguardsDeliveryMethod,
  Section504SafeguardsMilestoneKey,
} from "@iep/domain/section504";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition, Result } from "../types";

// OBL-066 / 34 CFR §104.36 — record delivery of a §504 procedural-
// safeguards notice for a single milestone. One milestone per
// invocation so each audit row maps to one delivery event.

type Section504SafeguardsServices = Pick<Services, "db" | "audit" | "section504">;

type Section504SafeguardsOutput = {
  planId: string;
  studentId: string;
  milestone: Section504SafeguardsMilestoneKey;
  deliveredAt: string;
  deliveryMethod: Section504SafeguardsDeliveryMethod;
};

export const section504SafeguardsRecordedMutation: MutationDefinition<
  typeof section504SafeguardsRecordedSchema,
  Section504SafeguardsOutput,
  Section504SafeguardsServices
> = {
  name: "section_504.safeguards_recorded",
  schema: section504SafeguardsRecordedSchema,
  policy: ["administrator", "case_manager"],

  validate: (): Result<void> => ({ ok: true, data: undefined }),

  mutate: async (tx, services, input, persona) => {
    const plan = await services.section504.get(tx, input.planId);
    if (!plan) throw new Error("§504 plan not found.");

    const deliveredIso = new Date(input.deliveredAt).toISOString();
    const updated = await services.section504.recordSafeguardDelivery(tx, {
      planId: input.planId,
      milestone: input.milestone,
      delivery: {
        deliveredAt: deliveredIso,
        deliveryMethod: input.deliveryMethod,
        notes: input.notes,
        recordedBy: persona.personId,
      },
    });
    if (!updated) throw new Error("§504 plan disappeared mid-update.");

    return {
      planId: input.planId,
      studentId: plan.studentId,
      milestone: input.milestone as Section504SafeguardsMilestoneKey,
      deliveredAt: deliveredIso,
      deliveryMethod: input.deliveryMethod as Section504SafeguardsDeliveryMethod,
    };
  },

  audit: (output, input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "section_504.safeguards_recorded",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: {
        planId: output.planId,
        milestone: output.milestone,
        deliveredAt: output.deliveredAt,
        deliveryMethod: output.deliveryMethod,
        ...(input.notes ? { notes: input.notes } : {}),
      },
      after: {
        milestone: output.milestone,
        deliveredAt: output.deliveredAt,
        deliveryMethod: output.deliveryMethod,
      },
    },
  ],
};

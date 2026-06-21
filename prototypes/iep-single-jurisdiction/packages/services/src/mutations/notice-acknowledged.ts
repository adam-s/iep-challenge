import { z } from "zod";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Family acknowledgement of a portal-delivered implementation notice.
// Reason codes encoded in thrown messages so the action layer can map
// back to its typed result envelope.
//
//   "not_found"      → notice missing
//   "not_recipient"  → caller is not the notice's recipientPersonId
//   "already"        → notice already acknowledged

export const noticeAcknowledgeSchema = z.object({
  noticeId: z.string().uuid(),
});

type NoticeAcknowledgedServices = Pick<Services, "db" | "audit" | "notices">;

type NoticeAcknowledgedOutput = {
  noticeId: string;
  iepVersionId: string;
  beforeStatus: string;
  afterStatus: string;
  acknowledgedAt: Date;
};

export const noticeAcknowledgedMutation: MutationDefinition<
  typeof noticeAcknowledgeSchema,
  NoticeAcknowledgedOutput,
  NoticeAcknowledgedServices
> = {
  name: "notice.acknowledged",
  schema: noticeAcknowledgeSchema,
  policy: [], // recipient check happens in mutate

  mutate: async (tx, services, input, persona) => {
    const notice = await services.notices.get(tx, input.noticeId);
    if (!notice) throw new Error("not_found");
    if (notice.recipientPersonId !== persona.personId) {
      throw new Error("not_recipient");
    }
    if (notice.acknowledgedAt) throw new Error("already");

    const updated = await services.notices.acknowledge(tx, notice.id);
    if (!updated) throw new Error("already");

    return {
      noticeId: notice.id,
      iepVersionId: notice.iepVersionId,
      beforeStatus: notice.status,
      afterStatus: updated.status,
      acknowledgedAt: updated.acknowledgedAt as Date,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "notice.acknowledged",
      resourceKind: "iep_version",
      resourceId: output.iepVersionId,
      aggregateKind: "iep_version",
      aggregateId: output.iepVersionId,
      before: { status: output.beforeStatus, acknowledgedAt: null },
      after: { status: output.afterStatus, acknowledgedAt: output.acknowledgedAt },
      metadata: { noticeId: output.noticeId },
    },
  ],
};

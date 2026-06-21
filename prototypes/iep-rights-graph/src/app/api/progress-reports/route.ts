import { z } from "zod";
import { withWriteRoute } from "@/lib/api/with-write-route";
import { buildProgressReportDraft } from "@/db/queries/progress";
import type { ActionKind } from "@/lib/rights/can-perform";

const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_draft"),
    iepVersionId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("submit_for_review"),
    iepVersionId: z.string().uuid(),
    draftEventId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("approve"),
    iepVersionId: z.string().uuid(),
    draftEventId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("request_changes"),
    iepVersionId: z.string().uuid(),
    draftEventId: z.string().uuid(),
    reason: z.string().min(1).max(2000),
  }),
]);

type Body = z.infer<typeof bodySchema>;

/** Map UI body action → canPerform ActionKind. */
function actionFor(body: Body): ActionKind {
  return body.action === "create_draft"
    ? { kind: "progress_report.create", iepVersionId: body.iepVersionId }
    : { kind: "progress_report.approve", iepVersionId: body.iepVersionId };
}

export const POST = withWriteRoute({
  schema: bodySchema,
  async handler({ tenantId, body, authorize, audit }) {
    const denied = await authorize(actionFor(body), {
      kind: "iep_version",
      id: body.iepVersionId,
    });
    if (denied) return denied;

    switch (body.action) {
      case "create_draft": {
        const draft = await buildProgressReportDraft({
          tenantId,
          iepVersionId: body.iepVersionId,
        });
        const { domainEventId } = await audit({
          action: "progress_report.draft.created",
          resourceKind: "iep_version",
          resourceId: body.iepVersionId,
          after: draft,
          emitDomainEvent: true,
        });
        return { ok: true, draftEventId: domainEventId, draft };
      }
      case "submit_for_review": {
        const { domainEventId } = await audit({
          action: "progress_report.submitted_for_review",
          resourceKind: "iep_version",
          resourceId: body.iepVersionId,
          metadata: { draftEventId: body.draftEventId },
          emitDomainEvent: true,
        });
        return { ok: true, eventId: domainEventId };
      }
      case "approve": {
        const { domainEventId } = await audit({
          action: "progress_report.approved",
          resourceKind: "iep_version",
          resourceId: body.iepVersionId,
          metadata: { draftEventId: body.draftEventId },
          emitDomainEvent: true,
        });
        return { ok: true, eventId: domainEventId };
      }
      case "request_changes": {
        const { domainEventId } = await audit({
          action: "progress_report.changes_requested",
          resourceKind: "iep_version",
          resourceId: body.iepVersionId,
          metadata: { draftEventId: body.draftEventId, reason: body.reason },
          emitDomainEvent: true,
        });
        return { ok: true, eventId: domainEventId };
      }
    }
  },
});

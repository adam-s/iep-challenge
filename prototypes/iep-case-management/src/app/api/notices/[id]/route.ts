import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { implementationNotices } from "@/db/schema";
import {
  withWriteRoute,
  badRequest,
  notFound,
} from "@/lib/api/with-write-route";

const bodySchema = z.object({
  action: z.literal("acknowledge"),
});

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return badRequest("invalid notice id");
  }
  return withWriteRoute({
    schema: bodySchema,
    async handler({ tx, persona, tenantId, authorize, audit }) {
      // Fetch the notice first so authorize can check the recipient identity.
      const [notice] = await tx
        .select()
        .from(implementationNotices)
        .where(
          and(
            eq(implementationNotices.tenantId, tenantId),
            eq(implementationNotices.id, id),
          ),
        )
        .limit(1);
      if (!notice) return notFound("notice not found");

      const denied = await authorize(
        {
          kind: "notice.acknowledge",
          noticeId: id,
          recipientPersonId: notice.recipientPersonId,
        },
        { kind: "person", id },
      );
      if (denied) return denied;

      // Idempotent: already-acknowledged notices return current state.
      if (notice.acknowledgedAt) {
        return {
          ok: true,
          noticeId: id,
          alreadyAcknowledged: true,
          acknowledgedAt: notice.acknowledgedAt.toISOString(),
        };
      }

      const now = new Date();
      await tx
        .update(implementationNotices)
        .set({
          status: "acknowledged",
          acknowledgedAt: now,
          deliveredAt: notice.deliveredAt ?? now,
        })
        .where(eq(implementationNotices.id, id));

      await audit({
        action: "notice.acknowledged",
        resourceKind: "person",
        resourceId: id,
        before: { status: notice.status, acknowledgedAt: null },
        after: { status: "acknowledged", acknowledgedAt: now.toISOString() },
        metadata: { iepVersionId: notice.iepVersionId },
        emitDomainEvent: true,
      });

      // Reference persona to satisfy lint; the audit row records the actor.
      void persona;

      return { ok: true, noticeId: id, acknowledgedAt: now.toISOString() };
    },
  })(req);
}

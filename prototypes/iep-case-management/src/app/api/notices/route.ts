import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { withWriteRoute } from "@/lib/api/with-write-route";
import { iepVersions, ieps, implementationNotices } from "@/db/schema";

/**
 * Create / re-deliver an implementation notice — sends the case manager's
 * "Send" or "Resend" button on /ieps/[id]/notify down to the database.
 *
 * Idempotent on (iepVersionId, recipientPersonId): if a notice already
 * exists in `delivered` status for this pair, we update its deliveredAt
 * timestamp and return the same row. If it doesn't exist, we create one.
 */

const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("send"),
    iepVersionId: z.string().uuid(),
    recipientPersonId: z.string().uuid(),
    /** Optional logical responsibility this notice covers (free-text ref). */
    responsibilityRef: z.string().optional(),
    /** Delivery channel; defaults to in_app since family uses the portal. */
    channel: z
      .enum(["email", "in_app", "portal", "sms", "paper"])
      .default("in_app"),
  }),
]);

export const POST = withWriteRoute({
  schema: bodySchema,
  async handler({ tx, body, tenantId, authorize, audit }) {
    if (body.action === "send") {
      // Resolve the student behind the version for the rights check.
      const [versionRow] = await tx
        .select({ studentId: ieps.studentId })
        .from(iepVersions)
        .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
        .where(
          and(
            eq(iepVersions.tenantId, tenantId),
            eq(iepVersions.id, body.iepVersionId),
          ),
        )
        .limit(1);
      if (!versionRow) {
        return { status: 404, body: { error: "iep version not found" } };
      }

      const denied = await authorize(
        { kind: "notice.send", studentId: versionRow.studentId },
        { kind: "student", id: versionRow.studentId },
      );
      if (denied) return denied;

      const now = new Date();

      // Idempotent: look for an existing row for (version, recipient).
      const [existing] = await tx
        .select({
          id: implementationNotices.id,
          status: implementationNotices.status,
          deliveredAt: implementationNotices.deliveredAt,
          acknowledgedAt: implementationNotices.acknowledgedAt,
        })
        .from(implementationNotices)
        .where(
          and(
            eq(implementationNotices.tenantId, tenantId),
            eq(implementationNotices.iepVersionId, body.iepVersionId),
            eq(
              implementationNotices.recipientPersonId,
              body.recipientPersonId,
            ),
          ),
        )
        .limit(1);

      if (existing) {
        // If already acknowledged, don't re-send blindly — keep state.
        if (existing.acknowledgedAt) {
          return {
            ok: true,
            noticeId: existing.id,
            alreadyAcknowledged: true,
          };
        }
        await tx
          .update(implementationNotices)
          .set({
            status: "delivered",
            deliveredAt: now,
            channel: body.channel,
          })
          .where(eq(implementationNotices.id, existing.id));
        await audit({
          action: "notice.resent",
          resourceKind: "person",
          resourceId: body.recipientPersonId,
          before: { status: existing.status },
          after: { status: "delivered", deliveredAt: now.toISOString() },
          metadata: { noticeId: existing.id, iepVersionId: body.iepVersionId },
          emitDomainEvent: true,
        });
        return { ok: true, noticeId: existing.id, resent: true };
      }

      const [row] = await tx
        .insert(implementationNotices)
        .values({
          tenantId,
          iepVersionId: body.iepVersionId,
          recipientPersonId: body.recipientPersonId,
          responsibilityRef: body.responsibilityRef ?? "implementation_notice",
          channel: body.channel,
          status: "delivered",
          deliveredAt: now,
        })
        .returning({ id: implementationNotices.id });

      await audit({
        action: "notice.sent",
        resourceKind: "person",
        resourceId: body.recipientPersonId,
        after: { status: "delivered", deliveredAt: now.toISOString() },
        metadata: { noticeId: row.id, iepVersionId: body.iepVersionId },
        emitDomainEvent: true,
      });
      return { ok: true, noticeId: row.id, sent: true };
    }
    return { status: 400, body: { error: "unknown action" } };
  },
});

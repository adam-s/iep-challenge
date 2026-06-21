import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { priorWrittenNotices } from "@/db/schema";
import {
  badRequest,
  notFound,
  withWriteRoute,
} from "@/lib/api/with-write-route";

/**
 * Family-facing Prior Written Notice acknowledgment.
 *
 * PATCH /api/pwn/[id] with { action: "acknowledge" }
 *
 * Anchored on [OBL-014] (PWN proposed/refused changes, 34 CFR §300.503(b))
 * and the [OBL-007] 5-school-day ARD-notice receipt obligation. The family
 * tap from `/family/notices/[id]` lands here; on success the row's
 * `acknowledgedAt` is set, an audit event is recorded, and the parent's
 * receipt is part of the FERPA-aligned disclosure trail ([OBL-015]).
 *
 * Idempotent: re-acknowledging returns the existing timestamp.
 */
const bodySchema = z.object({
  action: z.literal("acknowledge"),
  acknowledgedAt: z.string().optional(),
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
    async handler({ tx, persona, tenantId, body, authorize, audit }) {
      const [notice] = await tx
        .select()
        .from(priorWrittenNotices)
        .where(
          and(
            eq(priorWrittenNotices.tenantId, tenantId),
            eq(priorWrittenNotices.id, id),
          ),
        )
        .limit(1);
      if (!notice) return notFound("notice not found");

      const denied = await authorize(
        {
          kind: "pwn.acknowledge",
          noticeId: id,
          studentId: notice.studentId,
        },
        { kind: "student", id: notice.studentId },
      );
      if (denied) return denied;

      // A drafted notice has not been delivered to the family. Refuse to
      // acknowledge — there is nothing to acknowledge. Red-team #4 path:
      // a parent (or scraper) hitting PATCH on a draft id should fail.
      if (notice.status === "drafted") {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: "notice has not been delivered yet",
          }),
          { status: 409, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      // Idempotent — already-acknowledged returns existing timestamp.
      if (notice.acknowledgedAt) {
        return {
          ok: true,
          noticeId: id,
          acknowledgedAt: notice.acknowledgedAt.toISOString(),
          idempotent: true as const,
        };
      }

      const at = body.acknowledgedAt
        ? new Date(body.acknowledgedAt)
        : new Date();
      await tx
        .update(priorWrittenNotices)
        .set({ acknowledgedAt: at })
        .where(eq(priorWrittenNotices.id, id));

      await audit({
        action: "pwn.acknowledged",
        resourceKind: "student",
        resourceId: notice.studentId,
        metadata: {
          noticeId: id,
          triggerEvent: notice.triggerEvent,
          acknowledgedBy: persona.personId,
        },
        emitDomainEvent: true,
      });

      return {
        ok: true,
        noticeId: id,
        acknowledgedAt: at.toISOString(),
      };
    },
  })(req);
}

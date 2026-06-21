import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { badRequest, notFound, withWriteRoute } from "@/lib/api/with-write-route";
import { restraintIncidents } from "@/db/schema";

/**
 * OBL-061 (19 TAC §89.1053) — flip teaFormatDocumented + optionally back-fill
 * the same-day parent-notification timestamp. Admin-only (admins bypass
 * canPerform at the top).
 */
const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("document_tea_format"),
    parentNotifiedAt: z.string().datetime().optional(),
  }),
]);

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return badRequest("invalid restraint incident id");
  }
  return withWriteRoute({
    schema: bodySchema,
    async handler({ tx, body, tenantId, authorize, audit }) {
      const [row] = await tx
        .select()
        .from(restraintIncidents)
        .where(
          and(
            eq(restraintIncidents.tenantId, tenantId),
            eq(restraintIncidents.id, id),
          ),
        )
        .limit(1);
      if (!row) return notFound("restraint incident not found");

      const denied = await authorize(
        { kind: "restraint.document", restraintId: id, studentId: row.studentId },
        { kind: "student", id: row.studentId },
      );
      if (denied) return denied;

      if (row.teaFormatDocumented) {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: "TEA-format documentation already recorded",
          }),
          { status: 409, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      const now = new Date();
      const update: {
        teaFormatDocumented: boolean;
        teaFormatDocumentedAt: Date;
        parentNotifiedAt?: Date;
      } = {
        teaFormatDocumented: true,
        teaFormatDocumentedAt: now,
      };
      if (!row.parentNotifiedAt && body.parentNotifiedAt) {
        update.parentNotifiedAt = new Date(body.parentNotifiedAt);
      }

      await tx
        .update(restraintIncidents)
        .set(update)
        .where(eq(restraintIncidents.id, id));

      const { auditId } = await audit({
        action: "discipline.restraint_documented",
        resourceKind: "student",
        resourceId: row.studentId,
        metadata: {
          restraintId: id,
          parentNotifiedAt: update.parentNotifiedAt?.toISOString(),
        },
        emitDomainEvent: false,
      });
      return { ok: true, restraintId: id, auditId };
    },
  })(req);
}

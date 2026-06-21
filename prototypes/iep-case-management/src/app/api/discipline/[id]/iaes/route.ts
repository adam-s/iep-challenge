import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { badRequest, notFound, withWriteRoute } from "@/lib/api/with-write-route";
import { iaesPlacements } from "@/db/schema";

/**
 * OBL-059 lightweight ack — close out an active IAES placement by stamping
 * actualEndDate. Admin-only (admins bypass canPerform at the top).
 */
const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("set_actual_end"),
    actualEndDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "actualEndDate must be YYYY-MM-DD"),
  }),
]);

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return badRequest("invalid iaes placement id");
  }
  return withWriteRoute({
    schema: bodySchema,
    async handler({ tx, body, tenantId, authorize, audit }) {
      const [row] = await tx
        .select()
        .from(iaesPlacements)
        .where(
          and(
            eq(iaesPlacements.tenantId, tenantId),
            eq(iaesPlacements.id, id),
          ),
        )
        .limit(1);
      if (!row) return notFound("iaes placement not found");

      const denied = await authorize(
        { kind: "iaes.acknowledge", iaesId: id, studentId: row.studentId },
        { kind: "student", id: row.studentId },
      );
      if (denied) return denied;

      if (row.actualEndDate) {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: `placement already closed on ${row.actualEndDate}`,
          }),
          { status: 409, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      await tx
        .update(iaesPlacements)
        .set({ actualEndDate: body.actualEndDate })
        .where(eq(iaesPlacements.id, id));

      const { auditId } = await audit({
        action: "discipline.iaes_closed",
        resourceKind: "student",
        resourceId: row.studentId,
        metadata: { iaesId: id, actualEndDate: body.actualEndDate },
        emitDomainEvent: false,
      });
      return { ok: true, iaesId: id, actualEndDate: body.actualEndDate, auditId };
    },
  })(req);
}

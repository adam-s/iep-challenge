import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import {
  badRequest,
  notFound,
  withWriteRoute,
} from "@/lib/api/with-write-route";
import { meetings } from "@/db/schema";

const bodySchema = z.object({
  heldAt: z.string().optional(),
});

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return badRequest("invalid meeting id");
  }
  return withWriteRoute({
    schema: bodySchema,
    async handler({ tx, body, tenantId, authorize, audit }) {
      const [meeting] = await tx
        .select()
        .from(meetings)
        .where(and(eq(meetings.tenantId, tenantId), eq(meetings.id, id)))
        .limit(1);
      if (!meeting) return notFound("meeting not found");

      const denied = await authorize(
        { kind: "notice.send", studentId: meeting.studentId },
        { kind: "student", id: meeting.studentId },
      );
      if (denied) return denied;

      if (meeting.heldAt) {
        return {
          ok: true,
          meetingId: id,
          heldAt: meeting.heldAt.toISOString(),
          idempotent: true as const,
        };
      }
      const at = body.heldAt ? new Date(body.heldAt) : new Date();
      await tx.update(meetings).set({ heldAt: at }).where(eq(meetings.id, id));

      await audit({
        action: "ard.held",
        resourceKind: "student",
        resourceId: meeting.studentId,
        metadata: { meetingId: id, subtype: meeting.subtype },
        emitDomainEvent: true,
      });

      return { ok: true, meetingId: id, heldAt: at.toISOString() };
    },
  })(req);
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import {
  badRequest,
  notFound,
  withWriteRoute,
} from "@/lib/api/with-write-route";
import { meetings } from "@/db/schema";

const bodySchema = z.object({}).strict();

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
    async handler({ tx, persona, tenantId, authorize, audit }) {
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

      if (meeting.noticeSentAt) {
        return {
          ok: true,
          meetingId: id,
          noticeSentAt: meeting.noticeSentAt.toISOString(),
          idempotent: true as const,
        };
      }

      const now = new Date();
      await tx
        .update(meetings)
        .set({ noticeSentAt: now })
        .where(eq(meetings.id, id));

      const { auditId } = await audit({
        action: "ard.notice_sent",
        resourceKind: "student",
        resourceId: meeting.studentId,
        metadata: { meetingId: id, subtype: meeting.subtype },
        emitDomainEvent: true,
      });

      return {
        ok: true,
        meetingId: id,
        noticeSentAt: now.toISOString(),
        auditId,
      };
    },
  })(req);
}

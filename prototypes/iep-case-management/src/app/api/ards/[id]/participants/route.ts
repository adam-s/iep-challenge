import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import {
  badRequest,
  notFound,
  withWriteRoute,
} from "@/lib/api/with-write-route";
import { meetings } from "@/db/schema";

const postBodySchema = z.object({
  personId: z.string().uuid(),
  /** Optional role hint. Resolved authoritatively via role_assignments
   * at read time, so this is purely advisory metadata. */
  role: z.string().optional(),
});

const deleteBodySchema = z.object({
  personId: z.string().uuid(),
});

/**
 * POST  /api/ards/[id]/participants  — add a participant to a meeting.
 * DELETE same URL, body = { personId } — remove them.
 *
 * Updates `meetings.participants` jsonb in place. Authorization gates on
 * the case-manager-owns-this-student relationship (`ard.compose`).
 */
export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return badRequest("invalid meeting id");
  }
  return withWriteRoute({
    schema: postBodySchema,
    async handler({ tx, body, tenantId, authorize, audit }) {
      const [meeting] = await tx
        .select()
        .from(meetings)
        .where(and(eq(meetings.tenantId, tenantId), eq(meetings.id, id)))
        .limit(1);
      if (!meeting) return notFound("meeting not found");

      const denied = await authorize(
        { kind: "ard.compose", studentId: meeting.studentId, meetingId: id },
        { kind: "meeting", id },
      );
      if (denied) return denied;

      const existing = meeting.participants ?? [];
      if (existing.some((p) => p.personId === body.personId)) {
        return { ok: true, idempotent: true as const };
      }
      const next = [...existing, { personId: body.personId, role: body.role }];
      await tx
        .update(meetings)
        .set({ participants: next })
        .where(eq(meetings.id, id));

      const { auditId } = await audit({
        action: "ard.participant_added",
        resourceKind: "meeting",
        resourceId: id,
        after: { addedPersonId: body.personId },
        emitDomainEvent: true,
      });

      return { ok: true, participantCount: next.length, auditId };
    },
  })(req);
}

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return badRequest("invalid meeting id");
  }
  return withWriteRoute({
    schema: deleteBodySchema,
    async handler({ tx, body, tenantId, authorize, audit }) {
      const [meeting] = await tx
        .select()
        .from(meetings)
        .where(and(eq(meetings.tenantId, tenantId), eq(meetings.id, id)))
        .limit(1);
      if (!meeting) return notFound("meeting not found");

      const denied = await authorize(
        { kind: "ard.compose", studentId: meeting.studentId, meetingId: id },
        { kind: "meeting", id },
      );
      if (denied) return denied;

      const next = (meeting.participants ?? []).filter(
        (p) => p.personId !== body.personId,
      );
      await tx
        .update(meetings)
        .set({ participants: next })
        .where(eq(meetings.id, id));

      const { auditId } = await audit({
        action: "ard.participant_removed",
        resourceKind: "meeting",
        resourceId: id,
        after: { removedPersonId: body.personId },
        emitDomainEvent: true,
      });

      return { ok: true, participantCount: next.length, auditId };
    },
  })(req);
}

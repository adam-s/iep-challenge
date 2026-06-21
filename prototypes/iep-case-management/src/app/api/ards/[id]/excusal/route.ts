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
  personId: z.string().uuid(),
  writtenInput: z.string().min(1, "written input required for excusal"),
});

/**
 * POST /api/ards/[id]/excusal — case-manager records OBL-049 excusal:
 * a required member can be excused from attendance only if their written
 * input is on file. Sets `excusedAt + excusedInputProvided=true` on the
 * named participant. If the person isn't already on the participant list,
 * they're added in the excused state (covers the "Excuse before invite
 * lands" flow).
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
    schema: bodySchema,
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

      const now = new Date().toISOString();
      const existing = meeting.participants ?? [];
      let updated = existing.map((p) =>
        p.personId === body.personId
          ? {
              ...p,
              excusedAt: now,
              excusedInputProvided: true,
              writtenInput: body.writtenInput,
            }
          : p,
      );
      if (!existing.some((p) => p.personId === body.personId)) {
        updated = [
          ...existing,
          {
            personId: body.personId,
            excusedAt: now,
            excusedInputProvided: true,
            writtenInput: body.writtenInput,
          },
        ];
      }
      await tx
        .update(meetings)
        .set({ participants: updated })
        .where(eq(meetings.id, id));

      const { auditId } = await audit({
        action: "ard.participant_excused",
        resourceKind: "meeting",
        resourceId: id,
        after: { excusedPersonId: body.personId, excusedAt: now },
        emitDomainEvent: true,
      });

      return { ok: true, auditId };
    },
  })(req);
}

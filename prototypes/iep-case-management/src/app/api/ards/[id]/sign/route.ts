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
  agreement: z.enum(["agreed", "disagreed", "abstained"]),
});

/**
 * POST /api/ards/[id]/sign — OBL-037 per-member signature ceremony at
 * minutes time. The acting persona signs for themselves and records an
 * agreement posture. recordingGate consumes signatureAt + agreement to
 * decide whether the meeting can transition to recording state.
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
    async handler({ tx, body, persona, tenantId, authorize, audit }) {
      const [meeting] = await tx
        .select()
        .from(meetings)
        .where(and(eq(meetings.tenantId, tenantId), eq(meetings.id, id)))
        .limit(1);
      if (!meeting) return notFound("meeting not found");

      const onRoster = (meeting.participants ?? []).some(
        (p) => p.personId === persona.personId,
      );
      if (!onRoster) {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: "you are not on the participant list",
          }),
          { status: 403, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      const denied = await authorize(
        {
          kind: "ard.attendance.respond",
          meetingId: id,
          actorPersonId: persona.personId,
        },
        { kind: "meeting", id },
      );
      if (denied) return denied;

      const now = new Date().toISOString();
      const updated = (meeting.participants ?? []).map((p) =>
        p.personId === persona.personId
          ? { ...p, signatureAt: now, agreement: body.agreement }
          : p,
      );
      await tx
        .update(meetings)
        .set({ participants: updated })
        .where(eq(meetings.id, id));

      const { auditId } = await audit({
        action: "ard.participant_signed",
        resourceKind: "meeting",
        resourceId: id,
        after: { personId: persona.personId, agreement: body.agreement },
        emitDomainEvent: true,
      });

      return { ok: true, agreement: body.agreement, auditId };
    },
  })(req);
}

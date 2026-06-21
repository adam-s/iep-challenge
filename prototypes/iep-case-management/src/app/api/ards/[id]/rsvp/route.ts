import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import {
  badRequest,
  notFound,
  withWriteRoute,
} from "@/lib/api/with-write-route";
import { meetings } from "@/db/schema";

const bodySchema = z.discriminatedUnion("response", [
  z.object({ response: z.literal("accept") }),
  z.object({
    response: z.literal("decline_with_input"),
    writtenInput: z.string().min(1, "written input required when declining"),
  }),
]);

/**
 * POST /api/ards/[id]/rsvp — implementer self-action against their own
 * invitation. Two responses:
 *   • "accept" → sets confirmedAt
 *   • "decline_with_input" → sets excusedAt + excusedInputProvided=true
 *     + writtenInput (OBL-049). Same effect as case-manager-recorded
 *     excusal but originated by the implementer themselves.
 *
 * Authorization: the acting persona must equal the participant on the
 * meeting (no one RSVPs on behalf of another implementer).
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
            reason: "you are not invited to this meeting",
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
      const updated = (meeting.participants ?? []).map((p) => {
        if (p.personId !== persona.personId) return p;
        if (body.response === "accept") {
          return { ...p, confirmedAt: now };
        }
        return {
          ...p,
          excusedAt: now,
          excusedInputProvided: true,
          writtenInput: body.writtenInput,
        };
      });
      await tx
        .update(meetings)
        .set({ participants: updated })
        .where(eq(meetings.id, id));

      const { auditId } = await audit({
        action:
          body.response === "accept"
            ? "ard.invitation_accepted"
            : "ard.invitation_declined_with_input",
        resourceKind: "meeting",
        resourceId: id,
        after: { personId: persona.personId, response: body.response },
        emitDomainEvent: true,
      });

      return { ok: true, response: body.response, auditId };
    },
  })(req);
}

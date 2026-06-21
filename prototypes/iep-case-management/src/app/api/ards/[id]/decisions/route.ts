import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import {
  badRequest,
  notFound,
  withWriteRoute,
} from "@/lib/api/with-write-route";
import { ardDecisions, meetings } from "@/db/schema";

const TRIGGER = z.enum([
  "propose_initiate",
  "propose_change",
  "refuse_initiate",
  "refuse_change",
]);
const SCOPE = z.enum([
  "identification",
  "evaluation",
  "placement",
  "fape_provision",
]);

const bodySchema = z.object({
  kind: z.string().min(1).max(80),
  narrative: z.string().min(1).max(4000),
  pwnTriggerEvent: TRIGGER.optional(),
  pwnTriggerScope: SCOPE.optional(),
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
    async handler({ tx, body, persona, tenantId, authorize, audit }) {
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

      const [row] = await tx
        .insert(ardDecisions)
        .values({
          tenantId,
          meetingId: id,
          kind: body.kind,
          narrative: body.narrative,
          pwnTriggerEvent: body.pwnTriggerEvent ?? null,
          pwnTriggerScope: body.pwnTriggerScope ?? null,
          recordedByPersonId: persona.personId,
        })
        .returning({ id: ardDecisions.id });

      const { auditId } = await audit({
        action: "ard.decision_recorded",
        resourceKind: "student",
        resourceId: meeting.studentId,
        metadata: {
          meetingId: id,
          decisionId: row.id,
          kind: body.kind,
        },
        emitDomainEvent: true,
      });

      return { ok: true, meetingId: id, decisionId: row.id, auditId };
    },
  })(req);
}

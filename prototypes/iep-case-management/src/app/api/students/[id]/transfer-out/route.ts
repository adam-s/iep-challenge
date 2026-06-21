import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { badRequest, notFound, withWriteRoute } from "@/lib/api/with-write-route";
import { students } from "@/db/schema";
import {
  nextTransferState,
  type TransferEvent,
  type TransferSnapshot,
} from "@/lib/students/transfer";
import { defaultCalendarRegistry } from "@/lib/deadlines/default-registry";
import { getNow } from "@/lib/clock/now";

/**
 * Cluster 7 / OBL-050 — outgoing inter-district transfer.
 *
 * Three actions:
 *   • initiate            — fresh outgoing transfer; 10-school-day records clock starts.
 *   • mark_records_sent   — flips records_requested → records_received.
 *   • close               — closes the lifecycle.
 *
 * State machine guards live in lib/students/transfer.ts; this route is just
 * the persistence + audit shell.
 */

const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("initiate"),
    partnerLea: z.string().min(1),
    notes: z.string().optional(),
  }),
  z.object({
    action: z.literal("mark_records_sent"),
    notes: z.string().optional(),
  }),
  z.object({
    action: z.literal("close"),
    notes: z.string().optional(),
  }),
]);

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return badRequest("invalid student id");
  }

  return withWriteRoute({
    schema: bodySchema,
    async handler({ tx, body, persona, tenantId, authorize, audit }) {
      const [student] = await tx
        .select({ id: students.id, metadata: students.metadata })
        .from(students)
        .where(and(eq(students.tenantId, tenantId), eq(students.id, id)))
        .limit(1);
      if (!student) return notFound("student not found");

      const denied = await authorize(
        { kind: "transfer.manage", studentId: student.id },
        { kind: "student", id: student.id },
      );
      if (denied) return denied;

      const priorMetadata = (student.metadata ?? {}) as Record<string, unknown>;
      const prior = (priorMetadata.transfer ?? null) as TransferSnapshot | null;
      const previousStatus = prior?.status ?? null;

      const event: TransferEvent =
        body.action === "initiate"
          ? {
              kind: "initiate",
              direction: "out",
              partnerLea: body.partnerLea,
              actorPersonId: persona.personId,
              notes: body.notes,
            }
          : body.action === "mark_records_sent"
            ? { kind: "mark_records_sent", notes: body.notes }
            : { kind: "close", notes: body.notes };

      const now = await getNow();
      const result = nextTransferState(
        prior,
        event,
        now,
        defaultCalendarRegistry(),
      );
      if (!result.ok) {
        return new Response(
          JSON.stringify({ ok: false, reason: result.reason }),
          { status: 409, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      const nextMetadata = { ...priorMetadata, transfer: result.next };
      await tx
        .update(students)
        .set({ metadata: nextMetadata, updatedAt: new Date() })
        .where(eq(students.id, student.id));

      const { auditId } = await audit({
        action: `transfer.${event.kind}`,
        resourceKind: "student",
        resourceId: student.id,
        after: result.next,
        metadata: {
          studentId: student.id,
          direction: "out",
          previousStatus,
          snapshot: result.next,
        },
        emitDomainEvent: true,
      });

      return { ok: true, snapshot: result.next, auditId };
    },
  })(req);
}

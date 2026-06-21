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
 * Cluster 7 / OBL-051 — incoming inter-district transfer.
 *
 * Five actions:
 *   • intake                            — fresh incoming transfer (records requested from sending LEA).
 *   • mark_records_received             — sending LEA has produced the record.
 *   • mark_comparable_services_started  — 30-calendar-day receiving-ARD clock starts.
 *   • mark_receiving_ard_held           — the convening ARD finished.
 *   • close                             — closes the lifecycle.
 */

const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("intake"),
    partnerLea: z.string().min(1),
    notes: z.string().optional(),
  }),
  z.object({
    action: z.literal("mark_records_received"),
    notes: z.string().optional(),
  }),
  z.object({
    action: z.literal("mark_comparable_services_started"),
    notes: z.string().optional(),
  }),
  z.object({
    action: z.literal("mark_receiving_ard_held"),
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
        body.action === "intake"
          ? {
              kind: "intake",
              direction: "in",
              partnerLea: body.partnerLea,
              actorPersonId: persona.personId,
              notes: body.notes,
            }
          : { kind: body.action, notes: body.notes };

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
          direction: "in",
          previousStatus,
          snapshot: result.next,
        },
        emitDomainEvent: true,
      });

      return { ok: true, snapshot: result.next, auditId };
    },
  })(req);
}

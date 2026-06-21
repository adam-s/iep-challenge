import { z } from "zod";
import { and, eq, gte, isNull } from "drizzle-orm";
import { withWriteRoute } from "@/lib/api/with-write-route";
import { meetings, recordsRequests } from "@/db/schema";
import { computeRecordsDeadline } from "@/lib/records";

const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    studentId: z.string().uuid(),
    requestingPartyPersonId: z.string().uuid(),
    scope: z.string().min(1),
    description: z.string().optional(),
    dateRange: z
      .object({ from: z.string(), to: z.string() })
      .optional(),
    requestedAt: z.string().optional(),
  }),
  z.object({
    action: z.literal("respond"),
    requestId: z.string().uuid(),
    studentId: z.string().uuid(),
    responseRecordsRef: z.string().min(1),
    status: z
      .enum(["delivered", "explanation_provided", "closed"])
      .default("delivered"),
  }),
]);

export const POST = withWriteRoute({
  schema: bodySchema,
  async handler({ tx, body, tenantId, authorize, audit }) {
    if (body.action === "create") {
      const denied = await authorize(
        { kind: "records_request.create", studentId: body.studentId },
        { kind: "student", id: body.studentId },
      );
      if (denied) return denied;

      const requestedAt = body.requestedAt ? new Date(body.requestedAt) : new Date();

      // Lookup upcoming meetings for the student.
      const upcoming = await tx
        .select({
          id: meetings.id,
          scheduledAt: meetings.scheduledAt,
          studentId: meetings.studentId,
        })
        .from(meetings)
        .where(
          and(
            eq(meetings.studentId, body.studentId),
            gte(meetings.scheduledAt, requestedAt),
          ),
        );

      const { deadline, basis } = computeRecordsDeadline({
        requestedAt,
        upcomingMeetings: upcoming
          .filter((m): m is typeof m & { scheduledAt: Date } => m.scheduledAt !== null)
          .map((m) => ({
            id: m.id,
            studentId: m.studentId,
            scheduledAt: m.scheduledAt.toISOString(),
          })),
        studentId: body.studentId,
      });

      const [row] = await tx
        .insert(recordsRequests)
        .values({
          tenantId,
          studentId: body.studentId,
          requestingPartyPersonId: body.requestingPartyPersonId,
          status: "received",
          requestedAt,
          requestedRecords: {
            scope: body.scope,
            description: body.description,
            dateRange: body.dateRange,
          },
          responseDueAt: deadline,
          metadata: { deadlineBasis: basis },
        })
        .returning({ id: recordsRequests.id });

      await audit({
        action: "records_request.created",
        resourceKind: "student",
        resourceId: body.studentId,
        metadata: {
          requestId: row.id,
          responseDueAt: deadline.toISOString(),
          deadlineBasis: basis,
        },
        emitDomainEvent: true,
      });
      return {
        ok: true,
        requestId: row.id,
        responseDueAt: deadline.toISOString(),
        basis,
      };
    }

    // action: respond
    const denied = await authorize(
      {
        kind: "records_request.respond",
        requestId: body.requestId,
        studentId: body.studentId,
      },
      { kind: "student", id: body.studentId },
    );
    if (denied) return denied;

    const [existing] = await tx
      .select()
      .from(recordsRequests)
      .where(
        and(
          eq(recordsRequests.id, body.requestId),
          eq(recordsRequests.studentId, body.studentId),
        ),
      )
      .limit(1);
    if (!existing) {
      return new Response(
        JSON.stringify({ ok: false, reason: "records request not found" }),
        { status: 404, headers: { "content-type": "application/json" } },
      ) as unknown as object;
    }

    await tx
      .update(recordsRequests)
      .set({
        status: body.status,
        responseRecordsRef: body.responseRecordsRef,
        respondedAt: new Date(),
      })
      .where(eq(recordsRequests.id, body.requestId));

    await audit({
      action: "records_request.responded",
      resourceKind: "student",
      resourceId: body.studentId,
      metadata: {
        requestId: body.requestId,
        responseRecordsRef: body.responseRecordsRef,
        status: body.status,
      },
      emitDomainEvent: true,
    });
    return { ok: true, requestId: body.requestId };
  },
});

// quiet the linter: isNull is exported for use elsewhere; suppress unused.
void isNull;

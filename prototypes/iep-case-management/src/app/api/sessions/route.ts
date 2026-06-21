import { z } from "zod";
import { serviceSessions } from "@/db/schema";
import { withWriteRoute } from "@/lib/api/with-write-route";

const bodySchema = z.object({
  serviceId: z.string().uuid(),
  studentId: z.string().uuid(),
  status: z.enum(["scheduled", "delivered", "missed", "modified", "cancelled"]),
  minutesDelivered: z.number().int().min(0).max(600).optional(),
  scheduledAt: z.string().datetime().optional(),
  deliveredAt: z.string().datetime().optional(),
  notes: z.string().max(2000).optional(),
  missReason: z.string().max(500).optional(),
});

export const POST = withWriteRoute({
  schema: bodySchema,
  async handler({ tx, body, persona, tenantId, authorize, audit }) {
    const denied = await authorize(
      {
        kind: "session.create",
        serviceId: body.serviceId,
        studentId: body.studentId,
      },
      { kind: "service_plan", id: body.serviceId },
    );
    if (denied) return denied;

    const [row] = await tx
      .insert(serviceSessions)
      .values({
        tenantId,
        serviceId: body.serviceId,
        studentId: body.studentId,
        providerPersonId: persona.personId,
        minutesDelivered: body.minutesDelivered ?? null,
        scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
        deliveredAt:
          body.status === "delivered"
            ? body.deliveredAt
              ? new Date(body.deliveredAt)
              : new Date()
            : null,
        status: body.status,
        missReason: body.missReason ?? null,
        notes: body.notes ?? null,
      })
      .returning({ id: serviceSessions.id });

    await audit({
      action: `service_session.${body.status}`,
      resourceKind: "service_plan",
      resourceId: body.serviceId,
      after: {
        sessionId: row.id,
        studentId: body.studentId,
        minutesDelivered: body.minutesDelivered,
        status: body.status,
      },
      emitDomainEvent: true,
    });

    return { ok: true, sessionId: row.id };
  },
});

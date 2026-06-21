import { z } from "zod";
import { goalMeasurements } from "@/db/schema";
import { withWriteRoute } from "@/lib/api/with-write-route";

const bodySchema = z.object({
  goalId: z.string().uuid(),
  capturedAt: z.string().datetime().optional(),
  value: z.string().max(500).optional(),
  rubric: z
    .enum(["independent", "with_prompt", "with_support", "not_yet"])
    .optional(),
  evidenceRef: z.string().uuid().optional(),
  notes: z.string().max(2000).optional(),
});

export const POST = withWriteRoute({
  schema: bodySchema,
  async handler({ tx, body, persona, tenantId, authorize, audit }) {
    const denied = await authorize(
      { kind: "measurement.create", goalId: body.goalId },
      { kind: "goal", id: body.goalId },
    );
    if (denied) return denied;

    const [row] = await tx
      .insert(goalMeasurements)
      .values({
        tenantId,
        goalId: body.goalId,
        capturedAt: body.capturedAt ? new Date(body.capturedAt) : new Date(),
        value: body.value ?? null,
        rubric: body.rubric ?? null,
        capturedBy: persona.personId,
        evidenceRef: body.evidenceRef ?? null,
        notes: body.notes ?? null,
      })
      .returning({ id: goalMeasurements.id });

    await audit({
      action: "goal_measurement.captured",
      resourceKind: "goal",
      resourceId: body.goalId,
      after: { measurementId: row.id, rubric: body.rubric, value: body.value },
      emitDomainEvent: true,
    });

    return { ok: true, measurementId: row.id };
  },
});

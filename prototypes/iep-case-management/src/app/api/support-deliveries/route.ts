import { z } from "zod";
import { eq } from "drizzle-orm";
import { evidenceItems, supportObligations } from "@/db/schema";
import { withWriteRoute, notFound } from "@/lib/api/with-write-route";

const bodySchema = z.object({
  supportId: z.string().uuid(),
  studentId: z.string().uuid(),
  lessonId: z.string().uuid(),
  deliveredState: z.enum([
    "delivered",
    "modified",
    "not_applicable",
    "blocked",
    "not_yet",
  ]),
  outcomeRubric: z
    .enum(["independent", "with_prompt", "with_support", "not_yet"])
    .optional(),
  notes: z.string().max(2000).optional(),
});

export const POST = withWriteRoute({
  schema: bodySchema,
  async handler({ tx, body, persona, tenantId, authorize, audit }) {
    const denied = await authorize(
      {
        kind: "support_delivery.record",
        supportId: body.supportId,
        studentId: body.studentId,
        lessonId: body.lessonId,
      },
      { kind: "support", id: body.supportId },
    );
    if (denied) return denied;

    // Resolve iep_version_id so evidence is anchored to the plan.
    const [supportRow] = await tx
      .select({ iepVersionId: supportObligations.iepVersionId })
      .from(supportObligations)
      .where(eq(supportObligations.id, body.supportId))
      .limit(1);
    if (!supportRow) return notFound("support not found");

    const [row] = await tx
      .insert(evidenceItems)
      .values({
        tenantId,
        studentId: body.studentId,
        iepVersionId: supportRow.iepVersionId,
        supportId: body.supportId,
        capturedBy: persona.personId,
        capturedAt: new Date(),
        artifactType: "support_delivery",
        summary: body.notes ?? null,
        metadata: {
          state: body.deliveredState,
          outcomeRubric: body.outcomeRubric ?? null,
          lessonId: body.lessonId,
        },
      })
      .returning({ id: evidenceItems.id });

    await audit({
      action: "support_delivery.recorded",
      resourceKind: "evidence",
      resourceId: row.id,
      after: {
        supportId: body.supportId,
        studentId: body.studentId,
        lessonId: body.lessonId,
        state: body.deliveredState,
      },
      metadata: { lessonId: body.lessonId, supportId: body.supportId },
      emitDomainEvent: true,
    });

    return { ok: true, evidenceId: row.id };
  },
});

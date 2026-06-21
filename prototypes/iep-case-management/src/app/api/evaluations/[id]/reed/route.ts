import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { badRequest, notFound, withWriteRoute } from "@/lib/api/with-write-route";
import { evaluations, reedRecords } from "@/db/schema";
import {
  REED_AREAS,
  REED_DECISIONS,
} from "@/lib/notices/reed-areas";

/**
 * OBL-006 — capture (or replace) the REED record for an evaluation.
 * Idempotent on `evaluationId`: a second submission updates the existing
 * row rather than creating a duplicate. The team can re-review and
 * resave; the audit trail records every save.
 */
const areaSchema = z.object({
  decision: z.enum(REED_DECISIONS),
  rationale: z.string().max(2000).optional(),
});

const bodySchema = z.object({
  evaluationId: z.string().uuid(),
  studentId: z.string().uuid(),
  conductedAt: z.string(),
  parentInformedAt: z.string().optional(),
  rationale: z.string().max(4000).optional(),
  attendees: z
    .array(
      z.object({
        displayName: z.string().min(1),
        role: z.string().optional(),
      }),
    )
    .min(1),
  evaluationAreas: z.record(z.enum(REED_AREAS), areaSchema),
});

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success)
    return badRequest("invalid evaluation id");

  return withWriteRoute({
    schema: bodySchema,
    async handler({ tx, body, tenantId, authorize, audit }) {
      if (body.evaluationId !== id) {
        return badRequest("evaluationId mismatch");
      }
      const denied = await authorize(
        {
          kind: "reed.record",
          evaluationId: id,
          studentId: body.studentId,
        },
        { kind: "student", id: body.studentId },
      );
      if (denied) return denied;

      // Confirm the evaluation exists in this tenant + matches the student
      // in the body (route + body cannot disagree).
      const [evalRow] = await tx
        .select({
          id: evaluations.id,
          studentId: evaluations.studentId,
        })
        .from(evaluations)
        .where(
          and(eq(evaluations.tenantId, tenantId), eq(evaluations.id, id)),
        )
        .limit(1);
      if (!evalRow) return notFound("evaluation not found");
      if (evalRow.studentId !== body.studentId) {
        return badRequest("studentId does not match evaluation");
      }

      // Verify every REED area is present (zod allows partial records, we
      // require all 7 areas to have a decision).
      const missing = REED_AREAS.filter((a) => !body.evaluationAreas[a]);
      if (missing.length > 0) {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: `REED missing decisions for: ${missing.join(", ")}`,
          }),
          { status: 422, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      // §300.305(a)(2) flag — additional assessments needed if ANY area
      // says so. Surfaced on the eval detail page.
      const additionalAssessmentsNeeded = Object.values(
        body.evaluationAreas,
      ).some((entry) => entry?.decision === "additional_assessment_needed");

      const [existing] = await tx
        .select({ id: reedRecords.id })
        .from(reedRecords)
        .where(
          and(
            eq(reedRecords.tenantId, tenantId),
            eq(reedRecords.evaluationId, id),
          ),
        )
        .limit(1);

      const values = {
        conductedAt: body.conductedAt,
        attendees: body.attendees,
        additionalAssessmentsNeeded,
        rationale: body.rationale ?? null,
        parentInformedOfRightToRequestAt: body.parentInformedAt ?? null,
        metadata: { evaluationAreas: body.evaluationAreas },
      };

      let reedId: string;
      if (existing) {
        await tx
          .update(reedRecords)
          .set(values)
          .where(eq(reedRecords.id, existing.id));
        reedId = existing.id;
      } else {
        const [row] = await tx
          .insert(reedRecords)
          .values({
            tenantId,
            studentId: body.studentId,
            evaluationId: id,
            ...values,
          })
          .returning({ id: reedRecords.id });
        reedId = row.id;
      }

      const { auditId } = await audit({
        action: existing ? "reed.updated" : "reed.recorded",
        resourceKind: "student",
        resourceId: body.studentId,
        after: {
          reedId,
          evaluationId: id,
          additionalAssessmentsNeeded,
        },
        metadata: { areas: Object.keys(body.evaluationAreas) },
        emitDomainEvent: true,
      });

      return { ok: true, reedId, auditId, updated: !!existing };
    },
  })(req);
}

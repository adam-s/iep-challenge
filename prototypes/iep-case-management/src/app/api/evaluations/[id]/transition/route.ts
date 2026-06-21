import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { badRequest, notFound, withWriteRoute } from "@/lib/api/with-write-route";
import { evaluations } from "@/db/schema";
import {
  nextEvaluationState,
  type EvaluationSnapshot,
} from "@/lib/machines/evaluation";

const bodySchema = z.object({
  // Optional patch fields the evaluator may set as part of the transition
  // (e.g., recording consentReceivedAt while advancing past consent_pending).
  patch: z
    .object({
      consentReceivedAt: z.string().optional(),
      reportDueAt: z.string().optional(),
      reportFinalizedAt: z.string().optional(),
      eligibilityOutcome: z.string().max(2000).optional(),
      assessmentsConducted: z
        .array(
          z.object({
            kind: z.string().min(1),
            instrument: z.string().min(1),
            conductedAt: z.string(),
          }),
        )
        .optional(),
    })
    .default({}),
});

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return badRequest("invalid evaluation id");
  }
  return withWriteRoute({
    schema: bodySchema,
    async handler({ tx, body, persona, tenantId, authorize, audit }) {
      const [existing] = await tx
        .select()
        .from(evaluations)
        .where(
          and(
            eq(evaluations.tenantId, tenantId),
            eq(evaluations.id, id),
          ),
        )
        .limit(1);
      if (!existing) return notFound("evaluation not found");

      const denied = await authorize(
        {
          kind: "evaluation.transition",
          evaluationId: id,
          studentId: existing.studentId,
        },
        { kind: "student", id: existing.studentId },
      );
      if (denied) return denied;

      // Apply patch first so the guard sees the intended state.
      const merged = {
        consentReceivedAt:
          body.patch.consentReceivedAt ??
          (existing.consentReceivedAt
            ? existing.consentReceivedAt.toString()
            : null),
        reportDueAt:
          body.patch.reportDueAt ??
          (existing.reportDueAt ? existing.reportDueAt.toString() : null),
        reportFinalizedAt:
          body.patch.reportFinalizedAt ??
          (existing.reportFinalizedAt
            ? existing.reportFinalizedAt.toString()
            : null),
        eligibilityOutcome:
          body.patch.eligibilityOutcome ?? existing.eligibilityOutcome,
        assessmentsConducted:
          body.patch.assessmentsConducted ?? existing.assessmentsConducted,
      };

      const snap: EvaluationSnapshot = {
        state: existing.state,
        consentReceivedAt: merged.consentReceivedAt,
        reportDueAt: merged.reportDueAt,
        reportFinalizedAt: merged.reportFinalizedAt,
        eligibilityDeterminedAt: existing.eligibilityDeterminedAt
          ? existing.eligibilityDeterminedAt.toString()
          : null,
        eligibilityOutcome: merged.eligibilityOutcome,
        assessmentsConducted: merged.assessmentsConducted,
      };
      const result = nextEvaluationState(snap);
      if (!result.ok) {
        return new Response(
          JSON.stringify({ ok: false, reason: result.reason }),
          {
            status: 409,
            headers: { "content-type": "application/json" },
          },
        ) as unknown as object;
      }

      // Build the update set. The reportFinalizedAt + eligibilityDeterminedAt
      // timestamps are derived from the transition target when not explicitly
      // patched, so the evaluator doesn't have to manually stamp them.
      const now = new Date();
      const updates: Partial<typeof evaluations.$inferInsert> = {
        state: result.to,
        ...(body.patch.consentReceivedAt
          ? { consentReceivedAt: body.patch.consentReceivedAt }
          : {}),
        ...(body.patch.reportDueAt
          ? { reportDueAt: body.patch.reportDueAt }
          : {}),
        ...(body.patch.eligibilityOutcome
          ? { eligibilityOutcome: body.patch.eligibilityOutcome }
          : {}),
        ...(body.patch.assessmentsConducted
          ? { assessmentsConducted: body.patch.assessmentsConducted }
          : {}),
        updatedAt: now,
      };
      if (result.to === "report_finalized" && !existing.reportFinalizedAt) {
        updates.reportFinalizedAt = now.toISOString().slice(0, 10);
      }
      if (
        result.to === "eligibility_determined" &&
        !existing.eligibilityDeterminedAt
      ) {
        updates.eligibilityDeterminedAt = now.toISOString().slice(0, 10);
      }

      const [updated] = await tx
        .update(evaluations)
        .set(updates)
        .where(eq(evaluations.id, id))
        .returning();

      const { auditId } = await audit({
        action: "evaluation.transitioned",
        resourceKind: "student",
        resourceId: existing.studentId,
        metadata: { evaluationId: id, from: existing.state, to: result.to },
        emitDomainEvent: true,
      });

      return {
        ok: true,
        evaluationId: updated.id,
        state: updated.state,
        auditId,
      };
    },
  })(req);
}

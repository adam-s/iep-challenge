import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, gte } from "drizzle-orm";
import { badRequest, notFound, withWriteRoute } from "@/lib/api/with-write-route";
import { ardDecisions, goals, iepVersions } from "@/db/schema";
import {
  findRecentFlagForGoal,
  flagWindowStart,
  type FlagCandidate,
} from "@/lib/notices/flag-idempotency";

/**
 * OBL-024 — SPED/RSP/gen-ed flag a goal for interim revision. The flag is a
 * pre-meeting `ardDecisions` row with `kind: "flag_for_revision"` and no
 * `meetingId` yet; the CM later schedules an interim ARD and the flag is
 * attached at that time.
 *
 * Idempotent on (goalId, recordedByPersonId) within 7 days — repeat clicks
 * during the same conversation don't fan out multiple rows. After 7 days the
 * flag is considered stale and a new one can be raised.
 */
const bodySchema = z.object({
  reason: z.string().min(3).max(2000),
});

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string; goalId: string }> },
): Promise<NextResponse> {
  const { id: studentId, goalId } = await ctx.params;
  if (!z.string().uuid().safeParse(studentId).success)
    return badRequest("invalid student id");
  if (!z.string().uuid().safeParse(goalId).success)
    return badRequest("invalid goal id");

  return withWriteRoute({
    schema: bodySchema,
    async handler({ tx, body, persona, tenantId, authorize, audit }) {
      const denied = await authorize(
        { kind: "goal.flagForRevision", goalId },
        { kind: "student", id: studentId },
      );
      if (denied) return denied;

      // Confirm the goal exists in this tenant and belongs to a version on
      // the named student's IEP — the rights check already vetted the
      // relationship, this is a 404 guard.
      const [goalRow] = await tx
        .select({ id: goals.id, iepVersionId: goals.iepVersionId })
        .from(goals)
        .where(and(eq(goals.tenantId, tenantId), eq(goals.id, goalId)))
        .limit(1);
      if (!goalRow) return notFound("goal not found");

      // Idempotency: same author flagging the SAME goal twice within 7
      // days resolves to the existing flag. Same author flagging a
      // DIFFERENT goal always creates a new flag — the goalId filter
      // happens in the helper (route SELECT only narrows by author +
      // kind + window because goalId lives in jsonb metadata).
      const windowStart = flagWindowStart(new Date());
      const candidates = (await tx
        .select({
          id: ardDecisions.id,
          decidedAt: ardDecisions.decidedAt,
          metadata: ardDecisions.metadata,
        })
        .from(ardDecisions)
        .where(
          and(
            eq(ardDecisions.tenantId, tenantId),
            eq(ardDecisions.kind, "flag_for_revision"),
            eq(ardDecisions.recordedByPersonId, persona.personId),
            gte(ardDecisions.decidedAt, windowStart),
          ),
        )
        .orderBy(desc(ardDecisions.decidedAt))) as unknown as FlagCandidate[];
      const recent = findRecentFlagForGoal(candidates, goalId);

      if (recent) {
        return {
          ok: true,
          alreadyFlagged: true,
          decisionId: recent.id,
        };
      }

      const narrative = `Goal flagged for interim revision: ${body.reason}`;
      const [row] = await tx
        .insert(ardDecisions)
        .values({
          tenantId,
          meetingId: null,
          kind: "flag_for_revision",
          narrative,
          pwnTriggerEvent: "interim_revision",
          pwnTriggerScope: "goal",
          recordedByPersonId: persona.personId,
          metadata: { goalId, studentId, iepVersionId: goalRow.iepVersionId },
        })
        .returning({ id: ardDecisions.id });

      const { auditId } = await audit({
        action: "goal.flagged_for_revision",
        resourceKind: "goal",
        resourceId: goalId,
        after: { reason: body.reason, decisionId: row.id },
        metadata: { studentId, iepVersionId: goalRow.iepVersionId },
        emitDomainEvent: true,
      });

      return { ok: true, decisionId: row.id, auditId };
    },
  })(req);
}

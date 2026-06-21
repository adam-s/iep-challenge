import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { badRequest, notFound, withWriteRoute } from "@/lib/api/with-write-route";
import { goals } from "@/db/schema";
import {
  ensureDraftProgressReport,
  finalizeProgressReport,
  listEntriesForReport,
} from "@/db/queries/progress-reports";

const bodySchema = z.object({
  windowStart: z.string(),
  windowEnd: z.string(),
});

/**
 * Finalize the active draft progress report for an IEP version and mark it
 * delivered. The case manager has reviewed every goal's status; on finalize
 * we flip the report state and emit a domain event. Family-facing rendering
 * lives on /family/progress (Phase 12 of the persona plan).
 *
 * Refuses to finalize when fewer entries exist than goals on the version —
 * forces the CM to make a deliberate call on every goal.
 */
export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ iepVersionId: string }> },
): Promise<NextResponse> {
  const { iepVersionId } = await ctx.params;
  if (!z.string().uuid().safeParse(iepVersionId).success) {
    return badRequest("invalid iep version id");
  }
  return withWriteRoute({
    schema: bodySchema,
    async handler({ tx, body, persona, tenantId, authorize, audit }) {
      const denied = await authorize(
        { kind: "progress_report.approve", iepVersionId },
        { kind: "iep_version", id: iepVersionId },
      );
      if (denied) return denied;

      const report = await ensureDraftProgressReport(tx, {
        tenantId,
        iepVersionId,
        windowStart: new Date(body.windowStart),
        windowEnd: new Date(body.windowEnd),
        actorPersonId: persona.personId,
      });
      if (!report) return notFound("progress report not found");

      const [entries, allGoals] = await Promise.all([
        listEntriesForReport(tenantId, report.id),
        tx
          .select({ id: goals.id })
          .from(goals)
          .where(
            and(
              eq(goals.tenantId, tenantId),
              eq(goals.iepVersionId, iepVersionId),
            ),
          ),
      ]);

      const decidedGoals = new Set(entries.map((e) => e.goalId));
      const missing = allGoals.filter((g) => !decidedGoals.has(g.id));
      if (missing.length > 0) {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: "every goal needs a status before finalize",
            missingGoalCount: missing.length,
          }),
          {
            status: 409,
            headers: { "content-type": "application/json" },
          },
        ) as unknown as object;
      }

      const finalized = await finalizeProgressReport(tx, {
        tenantId,
        progressReportId: report.id,
        actorPersonId: persona.personId,
      });

      const { auditId } = await audit({
        action: "progress_report.delivered",
        resourceKind: "iep_version",
        resourceId: iepVersionId,
        after: {
          progressReportId: finalized.id,
          deliveredAt: finalized.deliveredAt?.toISOString(),
        },
        emitDomainEvent: true,
      });

      return {
        ok: true,
        progressReportId: finalized.id,
        deliveredAt: finalized.deliveredAt?.toISOString(),
        auditId,
      };
    },
  })(req);
}

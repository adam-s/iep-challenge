import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { badRequest, withWriteRoute } from "@/lib/api/with-write-route";
import { goals } from "@/db/schema";
import {
  ensureDraftProgressReport,
  upsertProgressEntry,
} from "@/db/queries/progress-reports";

const bodySchema = z.object({
  goalId: z.string().uuid(),
  status: z.enum(["met", "continued", "modified", "discontinued"]),
  narrative: z.string().optional(),
  windowStart: z.string(),
  windowEnd: z.string(),
});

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

      // Guard: goal must belong to this iep_version (don't let a client
      // attach a foreign goal's status to someone else's report).
      const [goalRow] = await tx
        .select({ id: goals.id })
        .from(goals)
        .where(
          and(
            eq(goals.tenantId, tenantId),
            eq(goals.id, body.goalId),
            eq(goals.iepVersionId, iepVersionId),
          ),
        )
        .limit(1);
      if (!goalRow) {
        return badRequest("goal does not belong to this iep version");
      }

      const report = await ensureDraftProgressReport(tx, {
        tenantId,
        iepVersionId,
        windowStart: new Date(body.windowStart),
        windowEnd: new Date(body.windowEnd),
        actorPersonId: persona.personId,
      });

      const entry = await upsertProgressEntry(tx, {
        tenantId,
        progressReportId: report.id,
        goalId: body.goalId,
        status: body.status,
        narrative: body.narrative ?? null,
        actorPersonId: persona.personId,
      });

      await audit({
        action: "progress_report.entry_upserted",
        resourceKind: "iep_version",
        resourceId: iepVersionId,
        metadata: {
          progressReportId: report.id,
          goalId: body.goalId,
          status: body.status,
        },
      });

      return {
        ok: true,
        progressReportId: report.id,
        entryId: entry.id,
        status: entry.status,
      };
    },
  })(req);
}

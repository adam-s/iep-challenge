import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { badRequest, notFound, withWriteRoute } from "@/lib/api/with-write-route";
import { goals, iepVersions, implementationNotices, servicePlans } from "@/db/schema";
import {
  validateIepGoals,
  type GoalRow,
  type ServicePlanRow,
} from "@/lib/iep/goals/validate";
import { buildRoleSlicesForVersion, planFanout } from "@/lib/notices/role-slice";

/**
 * Finalize an IEP version — Cluster 1 of the post-MVP handoff.
 *
 * Transitions `iep_versions.approval_state: draft → effective` after
 * re-running OBL-011 (per-goal structure) + OBL-033 (service ↔ goal-domain
 * linkage) on the server. Refuses 409 with a structured shape that names
 * which goals/services are blocking; the client maps that into the
 * disabled-state aria-label on the next render.
 *
 * The page-level validation gate is duplicated here on purpose: the client
 * compute is a UX signal, not the policy boundary. A malicious client that
 * removes the disabled attribute and POSTs anyway gets the same 409.
 */
export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return badRequest("invalid iep version id");
  }

  return withWriteRoute({
    schema: z.object({}).passthrough(),
    async handler({ tx, persona, tenantId, authorize, audit }) {
      const denied = await authorize(
        { kind: "iep.finalize", iepVersionId: id },
        { kind: "iep_version", id },
      );
      if (denied) return denied;

      const [version] = await tx
        .select({
          id: iepVersions.id,
          approvalState: iepVersions.approvalState,
        })
        .from(iepVersions)
        .where(and(eq(iepVersions.tenantId, tenantId), eq(iepVersions.id, id)))
        .limit(1);
      if (!version) return notFound("iep version not found");

      if (version.approvalState !== "draft") {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: `version is ${version.approvalState}, only draft can be finalized`,
          }),
          { status: 409, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      const goalRows = (await tx
        .select()
        .from(goals)
        .where(
          and(eq(goals.tenantId, tenantId), eq(goals.iepVersionId, id)),
        )) as unknown as GoalRow[];
      const serviceRows = (await tx
        .select()
        .from(servicePlans)
        .where(
          and(
            eq(servicePlans.tenantId, tenantId),
            eq(servicePlans.iepVersionId, id),
          ),
        )) as unknown as ServicePlanRow[];

      if (goalRows.length === 0) {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: "cannot finalize an IEP version with zero goals",
          }),
          { status: 409, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      const result = validateIepGoals({
        goals: goalRows,
        servicePlans: serviceRows,
      });
      if (!result.ok) {
        const failingGoals = result.perGoal.filter((p) => !p.result.ok);
        const failingCount = failingGoals.length;
        const unlinkedCount = result.linkage.ok
          ? 0
          : result.linkage.unlinkedServicePlanIds.length;
        const reasonParts: string[] = [];
        if (failingCount > 0)
          reasonParts.push(
            `${failingCount} goal${failingCount === 1 ? "" : "s"} missing required structure`,
          );
        if (unlinkedCount > 0)
          reasonParts.push(
            `${unlinkedCount} service line${unlinkedCount === 1 ? "" : "s"} not linked to a goal domain`,
          );
        return new Response(
          JSON.stringify({
            ok: false,
            reason: reasonParts.join(" · "),
            failingGoals: failingGoals.map((p) => ({
              goalId: p.goalId,
              missing: p.result.ok ? [] : p.result.missing,
            })),
            unlinkedServicePlanIds: result.linkage.ok
              ? []
              : result.linkage.unlinkedServicePlanIds,
          }),
          { status: 409, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      await tx
        .update(iepVersions)
        .set({ approvalState: "effective" })
        .where(and(eq(iepVersions.tenantId, tenantId), eq(iepVersions.id, id)));

      // OBL-044 fan-out: one implementation_notice per distinct person who
      // owns a support or service line on this version, with the per-recipient
      // slice frozen at finalize time. effectiveAt stays null until the CM
      // hits "Mark implementation underway" (OBL-008) — that endpoint mirrors
      // the timestamp down onto these rows.
      const slices = await buildRoleSlicesForVersion(tx as never, tenantId, id);
      // One batch read for existing notices on this version, then plan
      // insert vs update against the slice set — extracted as planFanout
      // for unit-testability.
      const existingRows = await tx
        .select({ recipientPersonId: implementationNotices.recipientPersonId })
        .from(implementationNotices)
        .where(
          and(
            eq(implementationNotices.tenantId, tenantId),
            eq(implementationNotices.iepVersionId, id),
          ),
        );
      const existingIds = new Set(existingRows.map((r) => r.recipientPersonId));
      const plan = planFanout(slices, existingIds);
      for (const r of plan.toUpdate) {
        await tx
          .update(implementationNotices)
          .set({ roleAssignmentSlice: r.slice })
          .where(
            and(
              eq(implementationNotices.tenantId, tenantId),
              eq(implementationNotices.iepVersionId, id),
              eq(implementationNotices.recipientPersonId, r.recipientPersonId),
            ),
          );
      }
      if (plan.toInsert.length > 0) {
        await tx.insert(implementationNotices).values(
          plan.toInsert.map((r) => ({
            tenantId,
            iepVersionId: id,
            recipientPersonId: r.recipientPersonId,
            responsibilityRef: "implementer_assignment",
            channel: "in_app" as const,
            status: "pending" as const,
            roleAssignmentSlice: r.slice,
          })),
        );
      }
      const fannedOut = plan.fannedOutCount;

      const { auditId } = await audit({
        action: "iep_version.finalized",
        resourceKind: "iep_version",
        resourceId: id,
        before: { approvalState: "draft" },
        after: { approvalState: "effective", finalizedBy: persona.personId },
        metadata: { implementerNoticesFannedOut: fannedOut },
        emitDomainEvent: true,
      });

      return {
        ok: true,
        approvalState: "effective",
        auditId,
        implementerNoticesFannedOut: fannedOut,
      };
    },
  })(req);
}

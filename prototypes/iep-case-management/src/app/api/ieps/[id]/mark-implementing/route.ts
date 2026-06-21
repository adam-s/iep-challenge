import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { badRequest, notFound, withWriteRoute } from "@/lib/api/with-write-route";
import { iepVersions, implementationNotices } from "@/db/schema";

/**
 * OBL-008 (§300.323(c)(2)) — CM declares implementation underway on a
 * finalized IEP version. Stamps iep_versions.implementation_effective_at with
 * now(), mirrors the timestamp down onto sibling implementation_notices rows
 * that don't yet have one, and emits an audit row + domain event.
 *
 * Idempotent: if the version is already stamped, returns the existing
 * timestamp. Refuses 409 if the version isn't `effective` yet — there's no
 * implementation to declare before the ARD is finalized.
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
    async handler({ tx, tenantId, authorize, audit }) {
      const denied = await authorize(
        { kind: "iep.markImplementing", iepVersionId: id },
        { kind: "iep_version", id },
      );
      if (denied) return denied;

      const [version] = await tx
        .select({
          id: iepVersions.id,
          approvalState: iepVersions.approvalState,
          implementationEffectiveAt: iepVersions.implementationEffectiveAt,
        })
        .from(iepVersions)
        .where(and(eq(iepVersions.tenantId, tenantId), eq(iepVersions.id, id)))
        .limit(1);
      if (!version) return notFound("iep version not found");

      if (version.implementationEffectiveAt) {
        return {
          ok: true,
          alreadyStamped: true,
          implementationEffectiveAt:
            version.implementationEffectiveAt.toISOString(),
        };
      }

      if (version.approvalState !== "effective") {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: `version is ${version.approvalState}; finalize it before declaring implementation`,
          }),
          { status: 409, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      const now = new Date();

      await tx
        .update(iepVersions)
        .set({ implementationEffectiveAt: now })
        .where(and(eq(iepVersions.tenantId, tenantId), eq(iepVersions.id, id)));

      // Mirror the stamp onto each fanned-out implementer notice that hasn't
      // already been stamped — preserves any earlier per-notice effectiveAt.
      await tx
        .update(implementationNotices)
        .set({ effectiveAt: now })
        .where(
          and(
            eq(implementationNotices.tenantId, tenantId),
            eq(implementationNotices.iepVersionId, id),
            isNull(implementationNotices.effectiveAt),
          ),
        );

      const { auditId } = await audit({
        action: "iep_version.implementation_started",
        resourceKind: "iep_version",
        resourceId: id,
        before: { implementationEffectiveAt: null },
        after: { implementationEffectiveAt: now.toISOString() },
        emitDomainEvent: true,
      });

      return {
        ok: true,
        implementationEffectiveAt: now.toISOString(),
        auditId,
      };
    },
  })(req);
}

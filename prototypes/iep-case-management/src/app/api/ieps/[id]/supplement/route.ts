import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { badRequest, notFound, withWriteRoute } from "@/lib/api/with-write-route";
import { iepVersions, ieps } from "@/db/schema";
import {
  AUTISM_STRATEGIES,
  type AutismSupplement,
} from "@/lib/supplements/autism";
import {
  VI_ECC_AREAS,
  VI_EVALUATIONS,
  type ViSupplement,
} from "@/lib/supplements/vi";

/**
 * OBL-025 / OBL-026 — capture (or replace) the Texas autism or VI
 * supplement for an IEP version. Stored under
 * `iepVersions.metadata.autismSupplement` / `viSupplement` so no schema
 * migration is needed.
 *
 * Idempotent on iep version: re-posting replaces the supplement. Audit
 * trail records every save.
 */
const autismStrategyEntrySchema = z.object({
  considered: z.boolean(),
  included: z.boolean(),
  rationaleIfNotIncluded: z.string().max(2000).optional(),
});

const autismBodySchema = z.object({
  kind: z.literal("autism"),
  studentId: z.string().uuid(),
  strategies: z.record(z.enum(AUTISM_STRATEGIES), autismStrategyEntrySchema),
});

const viBodySchema = z.object({
  kind: z.literal("vi"),
  studentId: z.string().uuid(),
  evaluationsCompleted: z.record(z.enum(VI_EVALUATIONS), z.boolean()),
  brailleStatus: z.enum(["required", "exempted_by_ard"]),
  brailleExemptionRationale: z.string().max(2000).optional(),
  brailleExemptionEvidenceRef: z.string().max(500).optional(),
  eccAreasAddressed: z.record(z.enum(VI_ECC_AREAS), z.boolean()),
});

const bodySchema = z.discriminatedUnion("kind", [
  autismBodySchema,
  viBodySchema,
]);

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success)
    return badRequest("invalid iep version id");

  return withWriteRoute({
    schema: bodySchema,
    async handler({ tx, body, persona, tenantId, authorize, audit }) {
      const denied = await authorize(
        {
          kind: "iep.recordSupplement",
          iepVersionId: id,
          studentId: body.studentId,
          supplementKind: body.kind,
        },
        { kind: "iep_version", id },
      );
      if (denied) return denied;

      // Confirm the version exists in this tenant and belongs to the
      // student in the body (route + body cannot disagree).
      const [versionRow] = await tx
        .select({
          id: iepVersions.id,
          metadata: iepVersions.metadata,
          studentId: ieps.studentId,
        })
        .from(iepVersions)
        .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
        .where(
          and(eq(iepVersions.tenantId, tenantId), eq(iepVersions.id, id)),
        )
        .limit(1);
      if (!versionRow) return notFound("iep version not found");
      if (versionRow.studentId !== body.studentId) {
        return badRequest("studentId does not match iep version");
      }

      const recordedAt = new Date().toISOString();
      const meta = { ...(versionRow.metadata as Record<string, unknown>) };

      if (body.kind === "autism") {
        // Backfill any missing strategy with considered=false so the
        // shape stays complete on disk; the editor enforces "all 11
        // considered" but the route stays tolerant of partial saves
        // during in-progress editing.
        const strategies: AutismSupplement["strategies"] = Object.fromEntries(
          AUTISM_STRATEGIES.map((s) => [
            s,
            body.strategies[s] ?? {
              considered: false,
              included: false,
            },
          ]),
        ) as AutismSupplement["strategies"];
        const supplement: AutismSupplement = {
          strategies,
          recordedAt,
          recordedByPersonId: persona.personId,
        };
        meta.autismSupplement = supplement;
      } else {
        const evaluationsCompleted = Object.fromEntries(
          VI_EVALUATIONS.map((e) => [
            e,
            !!body.evaluationsCompleted[e],
          ]),
        ) as ViSupplement["evaluationsCompleted"];
        const eccAreasAddressed = Object.fromEntries(
          VI_ECC_AREAS.map((a) => [a, !!body.eccAreasAddressed[a]]),
        ) as ViSupplement["eccAreasAddressed"];
        const supplement: ViSupplement = {
          evaluationsCompleted,
          brailleStatus: body.brailleStatus,
          brailleExemptionRationale: body.brailleExemptionRationale,
          brailleExemptionEvidenceRef: body.brailleExemptionEvidenceRef,
          eccAreasAddressed,
          recordedAt,
          recordedByPersonId: persona.personId,
        };
        meta.viSupplement = supplement;
      }

      await tx
        .update(iepVersions)
        .set({ metadata: meta })
        .where(eq(iepVersions.id, id));

      const { auditId } = await audit({
        action:
          body.kind === "autism"
            ? "iep.autism_supplement_recorded"
            : "iep.vi_supplement_recorded",
        resourceKind: "iep_version",
        resourceId: id,
        after: {
          supplementKind: body.kind,
          recordedAt,
        },
        emitDomainEvent: true,
      });

      return { ok: true, auditId, kind: body.kind };
    },
  })(req);
}

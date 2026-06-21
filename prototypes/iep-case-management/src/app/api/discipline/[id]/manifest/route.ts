import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { badRequest, notFound, withWriteRoute } from "@/lib/api/with-write-route";
import { manifestationDeterminations } from "@/db/schema";

/**
 * Cluster 3 / OBL-058 — sign a manifestation determination.
 *
 * Mirrors the /api/pwn discriminated-union pattern:
 *   • `sign` — flips outcome pending → yes/no, stamps heldAt + rationale +
 *     FBA/BIP review flags, emits `discipline.manifestation_signed` with
 *     downstream-listener metadata (fbaReviewNeeded/bipReviewNeeded for the
 *     §300.530(f) follow-on).
 *   • `return` — appends a note to metadata.returnNotes[] for the case
 *     manager, keeps outcome=pending.
 *
 * Authoritative student-id comes from the row (red-team #1).
 */
const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("sign"),
    outcome: z.enum(["yes_manifestation", "no_manifestation"]),
    rationale: z
      .string()
      .transform((s) => s.trim())
      .refine((s) => s.length >= 20, "Rationale required — 20+ chars"),
    fbaConducted: z.boolean().default(false),
    bipReviewed: z.boolean().default(false),
  }),
  z.object({
    action: z.literal("return"),
    note: z
      .string()
      .transform((s) => s.trim())
      .refine((s) => s.length >= 8, "Return note required — 8+ chars"),
  }),
]);

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return badRequest("invalid mdr id");
  }

  return withWriteRoute({
    schema: bodySchema,
    async handler({ tx, body, persona, tenantId, authorize, audit }) {
      // Resolve first, then authorize on the row's authoritative studentId.
      const [row] = await tx
        .select()
        .from(manifestationDeterminations)
        .where(
          and(
            eq(manifestationDeterminations.tenantId, tenantId),
            eq(manifestationDeterminations.id, id),
          ),
        )
        .limit(1);
      if (!row) return notFound("mdr not found");

      const denied = await authorize(
        { kind: "discipline.manifest.record", mdrId: id, studentId: row.studentId },
        { kind: "student", id: row.studentId },
      );
      if (denied) return denied;

      if (row.outcome !== "pending") {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: `manifestation already ${row.outcome} — cannot re-sign`,
          }),
          { status: 409, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      if (body.action === "return") {
        const priorNotes = Array.isArray(
          (row.metadata as Record<string, unknown>)?.returnNotes,
        )
          ? ((row.metadata as Record<string, unknown>).returnNotes as Array<{
              note: string;
              actorPersonId: string;
              at: string;
            }>)
          : [];
        const at = new Date().toISOString();
        const nextMetadata = {
          ...(row.metadata as Record<string, unknown>),
          returnNotes: [
            ...priorNotes,
            { note: body.note, actorPersonId: persona.personId, at },
          ],
        };

        await tx
          .update(manifestationDeterminations)
          .set({ metadata: nextMetadata })
          .where(eq(manifestationDeterminations.id, id));

        const { auditId } = await audit({
          action: "discipline.manifestation_returned",
          resourceKind: "student",
          resourceId: row.studentId,
          metadata: { mdrId: id, note: body.note },
          emitDomainEvent: true,
        });
        return { ok: true, mdrId: id, returned: true, returnedAt: at, auditId };
      }

      // action: sign
      const heldAtIso = new Date().toISOString().slice(0, 10);
      await tx
        .update(manifestationDeterminations)
        .set({
          outcome: body.outcome,
          heldAt: heldAtIso,
          rationale: body.rationale,
          fbaConducted: body.fbaConducted,
          bipReviewed: body.bipReviewed,
        })
        .where(eq(manifestationDeterminations.id, id));

      const { auditId } = await audit({
        action: "discipline.manifestation_signed",
        resourceKind: "student",
        resourceId: row.studentId,
        before: { outcome: "pending" },
        after: {
          outcome: body.outcome,
          heldAt: heldAtIso,
          rationale: body.rationale,
          fbaConducted: body.fbaConducted,
          bipReviewed: body.bipReviewed,
        },
        metadata: {
          mdrId: id,
          outcome: body.outcome,
          // §300.530(f): if conduct WAS a manifestation, the team must conduct
          // an FBA and review/revise the BIP. Flagged here for the downstream
          // listener (deferred to a later cluster).
          fbaReviewNeeded: body.outcome === "yes_manifestation" && !body.fbaConducted,
          bipReviewNeeded: body.outcome === "yes_manifestation" && !body.bipReviewed,
        },
        emitDomainEvent: true,
      });

      return { ok: true, mdrId: id, outcome: body.outcome, auditId };
    },
  })(req);
}

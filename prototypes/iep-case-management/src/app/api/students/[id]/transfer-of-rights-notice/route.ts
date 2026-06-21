import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { badRequest, notFound, withWriteRoute } from "@/lib/api/with-write-route";
import {
  graphEdges,
  implementationNotices,
  persons,
  students,
} from "@/db/schema";
import { ageOnDate } from "@/lib/students/age";
import { getNow } from "@/lib/clock/now";

/**
 * Cluster 5 / OBL-018 — send the §300.520 transfer-of-rights notice to the
 * student's legal parties before they turn 18. Idempotent on
 * (iepVersionId, recipientPersonId, responsibilityRef): repeated POSTs
 * return the existing notices instead of fanning out duplicates.
 */
const TRANSFER_OF_RIGHTS_REF = "transfer_of_rights_notice";

const bodySchema = z.object({
  iepVersionId: z.string().uuid(),
  channel: z.enum(["in_app", "email", "portal", "paper"]).default("in_app"),
});

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id: studentId } = await ctx.params;
  if (!z.string().uuid().safeParse(studentId).success) {
    return badRequest("invalid student id");
  }

  return withWriteRoute({
    schema: bodySchema,
    async handler({ tx, body, tenantId, authorize, audit }) {
      const [student] = await tx
        .select({
          id: students.id,
          legalName: students.legalName,
          dob: students.dob,
        })
        .from(students)
        .where(
          and(eq(students.tenantId, tenantId), eq(students.id, studentId)),
        )
        .limit(1);
      if (!student) return notFound("student not found");

      const denied = await authorize(
        { kind: "notice.send", studentId: student.id },
        { kind: "student", id: student.id },
      );
      if (denied) return denied;

      const now = await getNow();
      const ageNow = ageOnDate(student.dob, now);
      if (ageNow == null) {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: "student dob not on file — cannot determine age",
          }),
          { status: 422, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }
      if (ageNow < 17) {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: `student is ${ageNow} — transfer-of-rights notice is sent before age 18 (typically at 17)`,
          }),
          { status: 422, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      // Legal parties: IS_LEGAL_PARTY_FOR person → student.
      const legalEdges = await tx
        .select({
          subjectId: graphEdges.subjectId,
          endAt: graphEdges.endAt,
        })
        .from(graphEdges)
        .where(
          and(
            eq(graphEdges.tenantId, tenantId),
            eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
            eq(graphEdges.objectId, student.id),
            eq(graphEdges.derived, false),
          ),
        );
      const activeLegalIds = legalEdges
        .filter((e) => !e.endAt || new Date(e.endAt) > now)
        .map((e) => e.subjectId);
      if (activeLegalIds.length === 0) {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: "no active legal parties on file for this student",
          }),
          { status: 422, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      // Idempotency: fetch existing transfer-of-rights notices on this
      // version + these recipients; only insert the missing ones.
      const existing = await tx
        .select({
          id: implementationNotices.id,
          recipientPersonId: implementationNotices.recipientPersonId,
        })
        .from(implementationNotices)
        .where(
          and(
            eq(implementationNotices.tenantId, tenantId),
            eq(implementationNotices.iepVersionId, body.iepVersionId),
            eq(implementationNotices.responsibilityRef, TRANSFER_OF_RIGHTS_REF),
            inArray(implementationNotices.recipientPersonId, activeLegalIds),
          ),
        );
      const alreadySent = new Set(existing.map((r) => r.recipientPersonId));
      const toInsert = activeLegalIds.filter((p) => !alreadySent.has(p));

      const inserted: Array<{ id: string; recipientPersonId: string }> = [];
      const isInApp = body.channel === "in_app";
      const deliveredAt = isInApp ? new Date() : null;
      for (const recipientPersonId of toInsert) {
        const [row] = await tx
          .insert(implementationNotices)
          .values({
            tenantId,
            iepVersionId: body.iepVersionId,
            recipientPersonId,
            responsibilityRef: TRANSFER_OF_RIGHTS_REF,
            channel: body.channel,
            status: isInApp ? "delivered" : "pending",
            deliveredAt,
          })
          .returning({
            id: implementationNotices.id,
            recipientPersonId: implementationNotices.recipientPersonId,
          });
        inserted.push(row);
      }

      // Person display names for the response payload (and audit).
      const recipientRows = inserted.length
        ? await tx
            .select({ id: persons.id, displayName: persons.displayName })
            .from(persons)
            .where(inArray(persons.id, inserted.map((i) => i.recipientPersonId)))
        : [];

      const { auditId } = await audit({
        action: "transition.transfer_of_rights_sent",
        resourceKind: "student",
        resourceId: student.id,
        metadata: {
          studentId: student.id,
          iepVersionId: body.iepVersionId,
          channel: body.channel,
          ageNow,
          recipientCount: inserted.length,
          alreadySentCount: alreadySent.size,
          // Student-persona path deferred — notice goes to legal parties
          // only until self-personas are seeded.
          studentPersonaMissing: true,
        },
        emitDomainEvent: true,
      });

      return {
        ok: true,
        recipientsNotified: inserted.length,
        alreadySent: alreadySent.size,
        notices: inserted.map((i) => ({
          id: i.id,
          recipientPersonId: i.recipientPersonId,
          recipientName:
            recipientRows.find((r) => r.id === i.recipientPersonId)
              ?.displayName ?? null,
        })),
        auditId,
      };
    },
  })(req);
}

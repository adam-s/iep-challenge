import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { badRequest, withWriteRoute } from "@/lib/api/with-write-route";
import { messages } from "@/db/schema";

/**
 * Cluster 13 — case manager logs a family-contact encounter. Append-only at
 * the route level: no PATCH/DELETE counterpart. CMs append a follow-up
 * entry rather than edit an existing one. The entry text is a
 * teacher-authored claim about a parent conversation, so the audit trail
 * captures author + timestamp + immutable body.
 */
const bodySchema = z.object({
  contactName: z.string().min(1).max(200),
  contactRelationship: z.string().max(120).optional(),
  mode: z.enum(["call", "email", "visit", "voicemail"]),
  summary: z.string().min(3).max(4000),
  outcome: z.string().max(2000).optional(),
  occurredAt: z.string().datetime().optional(),
});

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id: studentId } = await ctx.params;
  if (!z.string().uuid().safeParse(studentId).success)
    return badRequest("invalid student id");

  return withWriteRoute({
    schema: bodySchema,
    async handler({ tx, body, persona, tenantId, authorize, audit }) {
      const denied = await authorize(
        { kind: "contact_log.create", studentId },
        { kind: "student", id: studentId },
      );
      if (denied) return denied;

      const sentAt = body.occurredAt ? new Date(body.occurredAt) : new Date();
      const [row] = await tx
        .insert(messages)
        .values({
          tenantId,
          threadId: null,
          studentId,
          kind: "contact_log_entry",
          direction: "outbound",
          contactMode: body.mode,
          outcome: body.outcome ?? null,
          senderPersonId: persona.personId,
          sentAt,
          channel: "in_app",
          body: body.summary,
          deliveryStatus: "delivered",
          metadata: {
            contactName: body.contactName,
            contactRelationship: body.contactRelationship ?? null,
          },
        })
        .returning({ id: messages.id });

      const { auditId } = await audit({
        action: "contact_log.created",
        resourceKind: "student",
        resourceId: studentId,
        after: {
          messageId: row.id,
          mode: body.mode,
          contactName: body.contactName,
        },
        emitDomainEvent: true,
      });

      return { ok: true, messageId: row.id, auditId };
    },
  })(req);
}

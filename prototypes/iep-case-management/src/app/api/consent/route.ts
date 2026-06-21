import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { withWriteRoute } from "@/lib/api/with-write-route";
import {
  consentRecords,
  priorWrittenNotices,
} from "@/db/schema";
import {
  cessationOfServicesPwnDraft,
  validateConsentOrdering,
  type DeliveredPwn,
} from "@/lib/consent";

const consentTypeSchema = z.enum([
  "initial_evaluation",
  "initial_services",
  "reevaluation",
  "amendment_without_meeting",
  "meeting_participation",
  "records_release",
  "outside_agency_participation",
]);
const partyKindSchema = z.enum(["parent", "guardian", "self_student", "agency"]);

const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("record"),
    studentId: z.string().uuid(),
    consentType: consentTypeSchema,
    consentingPartyPersonId: z.string().uuid().optional(),
    consentingPartyKind: partyKindSchema,
    precedingPwnId: z.string().uuid().optional(),
    receivedAt: z.string().optional(),
  }),
  /**
   * Family response to a pending consent request. Surfaces from the
   * `/family/consent/[id]` decision aid: parent taps "Grant" (decision =
   * "received") or "Refuse" (decision = "refused"). Updates the existing
   * `consentRecords` row from `requested` → terminal status, anchored to
   * the consenting party's persona for the audit trail.
   */
  z.object({
    action: z.literal("respond"),
    consentId: z.string().uuid(),
    studentId: z.string().uuid(),
    decision: z.enum(["received", "refused"]),
    decidedAt: z.string().optional(),
  }),
  z.object({
    action: z.literal("revoke"),
    consentId: z.string().uuid(),
    studentId: z.string().uuid(),
    revokedAt: z.string().optional(),
    /** District-supplied procedural-safeguards + parent-assistance strings
     *  used to seed the auto-generated cessation-of-services PWN draft. */
    district: z.object({
      proceduralSafeguardsStatement: z.string(),
      parentAssistanceSources: z.string(),
    }),
  }),
]);

export const POST = withWriteRoute({
  schema: bodySchema,
  async handler({ tx, body, tenantId, persona, authorize, audit }) {
    if (body.action === "record") {
      const denied = await authorize(
        { kind: "consent.record", studentId: body.studentId },
        { kind: "student", id: body.studentId },
      );
      if (denied) return denied;

      // Pull delivered PWNs for the student to validate ordering.
      const pwns = await tx
        .select({
          id: priorWrittenNotices.id,
          triggerScope: priorWrittenNotices.triggerScope,
          status: priorWrittenNotices.status,
          studentId: priorWrittenNotices.studentId,
          deliveredAt: priorWrittenNotices.deliveredAt,
        })
        .from(priorWrittenNotices)
        .where(eq(priorWrittenNotices.studentId, body.studentId));
      const ordering = validateConsentOrdering({
        consent: {
          consentType: body.consentType,
          studentId: body.studentId,
          precedingPwnId: body.precedingPwnId,
        },
        pwnsForStudent: pwns.map(
          (p) =>
            ({
              id: p.id,
              triggerScope: p.triggerScope,
              status: p.status,
              studentId: p.studentId,
              deliveredAt: p.deliveredAt?.toISOString(),
            }) satisfies DeliveredPwn,
        ),
      });
      if (!ordering.ok) {
        return new Response(
          JSON.stringify({ ok: false, ordering }),
          { status: 422, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      const [row] = await tx
        .insert(consentRecords)
        .values({
          tenantId,
          studentId: body.studentId,
          consentingPartyPersonId: body.consentingPartyPersonId,
          consentingPartyKind: body.consentingPartyKind,
          consentType: body.consentType,
          status: "received",
          requestedAt: body.receivedAt ? new Date(body.receivedAt) : new Date(),
          effectiveAt: body.receivedAt ? new Date(body.receivedAt) : new Date(),
          precedingPwnId: body.precedingPwnId,
        })
        .returning({ id: consentRecords.id });

      await audit({
        action: "consent.recorded",
        resourceKind: "student",
        resourceId: body.studentId,
        metadata: {
          consentId: row.id,
          consentType: body.consentType,
          precedingPwnId: body.precedingPwnId,
        },
        emitDomainEvent: true,
      });
      return { ok: true, consentId: row.id };
    }

    if (body.action === "respond") {
      const denied = await authorize(
        { kind: "consent.respond", consentId: body.consentId, studentId: body.studentId },
        { kind: "student", id: body.studentId },
      );
      if (denied) return denied;

      const [existing] = await tx
        .select()
        .from(consentRecords)
        .where(
          and(
            eq(consentRecords.id, body.consentId),
            eq(consentRecords.studentId, body.studentId),
          ),
        )
        .limit(1);
      if (!existing) {
        return new Response(
          JSON.stringify({ ok: false, reason: "consent not found" }),
          { status: 404, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }
      if (existing.status !== "requested") {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: `consent already in terminal status: ${existing.status}`,
          }),
          { status: 409, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      const decidedAt = body.decidedAt ? new Date(body.decidedAt) : new Date();
      await tx
        .update(consentRecords)
        .set({
          status: body.decision,
          effectiveAt: decidedAt,
        })
        .where(eq(consentRecords.id, body.consentId));

      await audit({
        action:
          body.decision === "received"
            ? "consent.granted"
            : "consent.refused",
        resourceKind: "student",
        resourceId: body.studentId,
        metadata: {
          consentId: body.consentId,
          consentType: existing.consentType,
          decidedBy: persona.personId,
        },
        emitDomainEvent: true,
      });
      return {
        ok: true,
        consentId: body.consentId,
        decision: body.decision,
      };
    }

    // action: revoke
    const denied = await authorize(
      {
        kind: "consent.revoke",
        consentId: body.consentId,
        studentId: body.studentId,
      },
      { kind: "student", id: body.studentId },
    );
    if (denied) return denied;

    const [consent] = await tx
      .select()
      .from(consentRecords)
      .where(
        and(
          eq(consentRecords.id, body.consentId),
          eq(consentRecords.studentId, body.studentId),
        ),
      )
      .limit(1);
    if (!consent) {
      return new Response(JSON.stringify({ ok: false, reason: "consent not found" }), {
        status: 404,
        headers: { "content-type": "application/json" },
      }) as unknown as object;
    }

    const revokedAt = body.revokedAt ? new Date(body.revokedAt) : new Date();
    await tx
      .update(consentRecords)
      .set({ status: "revoked", revokedAt })
      .where(eq(consentRecords.id, body.consentId));

    // OBL-048: revocation of initial_services triggers cessation-of-services
    // PWN draft.
    let cessationPwnId: string | undefined;
    if (consent.consentType === "initial_services") {
      const draft = cessationOfServicesPwnDraft({
        revokedConsent: {
          id: consent.id,
          consentType: "initial_services",
          status: "revoked",
          studentId: consent.studentId,
          consentingPartyKind: consent.consentingPartyKind,
        },
        district: body.district,
      });
      const [pwn] = await tx
        .insert(priorWrittenNotices)
        .values({
          tenantId,
          studentId: body.studentId,
          triggerEvent: draft.triggerEvent,
          triggerScope: draft.triggerScope,
          status: "drafted",
          actionDescription: draft.actionDescription,
          rationale: draft.rationale,
          evaluationBasis: draft.evaluationBasis,
          proceduralSafeguardsStatement: draft.proceduralSafeguardsStatement,
          parentAssistanceSources: draft.parentAssistanceSources,
          optionsConsidered: draft.optionsConsidered,
          otherRelevantFactors: draft.otherRelevantFactors,
          parentLanguage: draft.parentLanguage,
          draftedByPersonId: persona.personId,
          metadata: { autoTrigger: "consent_revocation", consentId: consent.id },
        })
        .returning({ id: priorWrittenNotices.id });
      cessationPwnId = pwn.id;
    }

    await audit({
      action: "consent.revoked",
      resourceKind: "student",
      resourceId: body.studentId,
      metadata: {
        consentId: body.consentId,
        cessationPwnId,
        consentType: consent.consentType,
      },
      emitDomainEvent: true,
    });
    return { ok: true, consentId: body.consentId, cessationPwnId };
  },
});

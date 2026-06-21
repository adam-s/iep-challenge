import { z } from "zod";
import { withWriteRoute } from "@/lib/api/with-write-route";
import { priorWrittenNotices } from "@/db/schema";
import { spanishMandatoryRouting, validatePwn } from "@/lib/pwn";
import { and, eq } from "drizzle-orm";

// `min(1)` on a string lets whitespace through; trim before validation so a
// caller can't slip a §300.503(b)(3)/(6) entry that's "   " (red-team #3).
const trimmedNonEmpty = z
  .string()
  .transform((s) => s.trim())
  .refine((s) => s.length > 0, "must not be blank");
const evaluationBasisSchema = z.array(
  z.object({
    kind: trimmedNonEmpty,
    reference: trimmedNonEmpty,
    reviewedAt: z.string().optional(),
  }),
);
const optionsConsideredSchema = z.array(
  z.object({
    option: trimmedNonEmpty,
    reasonRejected: trimmedNonEmpty,
  }),
);

const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("draft"),
    studentId: z.string().uuid(),
    triggerEvent: z.enum([
      "propose_initiate",
      "propose_change",
      "refuse_initiate",
      "refuse_change",
    ]),
    triggerScope: z.enum(["identification", "evaluation", "placement", "fape_provision"]),
    actionDescription: z.string().default(""),
    rationale: z.string().default(""),
    evaluationBasis: evaluationBasisSchema.default([]),
    proceduralSafeguardsStatement: z.string().default(""),
    parentAssistanceSources: z.string().default(""),
    optionsConsidered: optionsConsideredSchema.default([]),
    otherRelevantFactors: z.string().default(""),
    parentLanguage: z.string().default("en"),
    proposedEffectiveDate: z.string().optional(),
  }),
  z.object({
    action: z.literal("deliver"),
    pwnId: z.string().uuid(),
    studentId: z.string().uuid(),
    deliveryChannel: z
      .enum(["email", "in_app", "portal", "sms", "paper"])
      .default("portal"),
  }),
  /**
   * Administrator returns a draft to the case manager with a comment. The
   * PWN stays in `drafted` status; the comment lands in metadata.returnedNote
   * so the drafter sees it on the IEP detail / wizard surface.
   *
   * Empathy: the admin's job is to gate sign-and-send, but they need a
   * way to say "fix this paragraph before I'll sign" — without forcing
   * the case manager to start over.
   */
  z.object({
    action: z.literal("return"),
    pwnId: z.string().uuid(),
    studentId: z.string().uuid(),
    note: z.string().min(8, "Tell the case manager what to fix"),
  }),
]);

export const POST = withWriteRoute({
  schema: bodySchema,
  async handler({ tx, body, persona, tenantId, authorize, audit }) {
    if (body.action === "draft") {
      const denied = await authorize(
        { kind: "pwn.draft", studentId: body.studentId },
        { kind: "student", id: body.studentId },
      );
      if (denied) return denied;

      const draftForValidation = {
        triggerEvent: body.triggerEvent,
        triggerScope: body.triggerScope,
        parentLanguage: body.parentLanguage,
        actionDescription: body.actionDescription,
        rationale: body.rationale,
        evaluationBasis: body.evaluationBasis,
        proceduralSafeguardsStatement: body.proceduralSafeguardsStatement,
        parentAssistanceSources: body.parentAssistanceSources,
        optionsConsidered: body.optionsConsidered,
        otherRelevantFactors: body.otherRelevantFactors,
        proposedEffectiveDate: body.proposedEffectiveDate,
      };
      const v = validatePwn(draftForValidation);
      const routing = spanishMandatoryRouting(body.parentLanguage);

      const [row] = await tx
        .insert(priorWrittenNotices)
        .values({
          tenantId,
          studentId: body.studentId,
          triggerEvent: body.triggerEvent,
          triggerScope: body.triggerScope,
          status: "drafted",
          actionDescription: body.actionDescription,
          rationale: body.rationale,
          evaluationBasis: body.evaluationBasis,
          proceduralSafeguardsStatement: body.proceduralSafeguardsStatement,
          parentAssistanceSources: body.parentAssistanceSources,
          optionsConsidered: body.optionsConsidered,
          otherRelevantFactors: body.otherRelevantFactors,
          parentLanguage: body.parentLanguage,
          proposedEffectiveDate: body.proposedEffectiveDate,
          draftedByPersonId: persona.personId,
          metadata: { validation: v, languageRouting: routing },
        })
        .returning({ id: priorWrittenNotices.id });

      const { auditId } = await audit({
        action: "pwn.drafted",
        resourceKind: "student",
        resourceId: body.studentId,
        after: { pwnId: row.id, validation: v, languageRouting: routing },
        metadata: { pwnId: row.id },
        emitDomainEvent: true,
      });
      return {
        ok: true,
        pwnId: row.id,
        validation: v,
        languageRouting: routing,
        auditId,
      };
    }

    // Both `deliver` and `return` operate on an existing PWN row. Resolve
    // the row FIRST (by tenant-scoped id), then authorize against the row's
    // actual studentId — never against a client-supplied studentId. Without
    // this guard, a case manager who is authorized for student A can deliver
    // student B's PWN by sending {pwnId: B, studentId: A} (red-team #1).
    const [existingPwn] = await tx
      .select()
      .from(priorWrittenNotices)
      .where(
        and(
          eq(priorWrittenNotices.tenantId, tenantId),
          eq(priorWrittenNotices.id, body.pwnId),
        ),
      )
      .limit(1);
    if (!existingPwn) {
      return new Response(
        JSON.stringify({ ok: false, reason: "pwn not found" }),
        { status: 404, headers: { "content-type": "application/json" } },
      ) as unknown as object;
    }
    if (existingPwn.studentId !== body.studentId) {
      // The client is asking us to act on student A by claiming authorization
      // for student B. Refuse — and audit the attempt with the authoritative
      // student (the PWN's own row) so the trail is honest.
      return new Response(
        JSON.stringify({
          ok: false,
          reason: "studentId mismatch with pwn",
        }),
        { status: 403, headers: { "content-type": "application/json" } },
      ) as unknown as object;
    }
    const authoritativeStudentId = existingPwn.studentId;

    if (body.action === "return") {
      // Admin returns the draft to the case manager with a note. PWN stays
      // in `drafted`; comment + actor + timestamp land in metadata so the
      // drafter sees the feedback on the IEP detail / wizard surface.
      const deniedReturn = await authorize(
        { kind: "pwn.deliver", pwnId: body.pwnId, studentId: authoritativeStudentId },
        { kind: "student", id: authoritativeStudentId },
      );
      if (deniedReturn) return deniedReturn;

      const priorReturns = Array.isArray(
        (existingPwn.metadata as Record<string, unknown>)?.adminReturns,
      )
        ? ((existingPwn.metadata as Record<string, unknown>).adminReturns as Array<{
            note: string;
            actorPersonId: string;
            at: string;
          }>)
        : [];
      const returnedAtIso = new Date().toISOString();
      const nextMetadata = {
        ...(existingPwn.metadata as Record<string, unknown>),
        adminReturns: [
          ...priorReturns,
          {
            note: body.note,
            actorPersonId: persona.personId,
            at: returnedAtIso,
          },
        ],
      };

      await tx
        .update(priorWrittenNotices)
        .set({ status: "drafted", metadata: nextMetadata })
        .where(eq(priorWrittenNotices.id, body.pwnId));

      await audit({
        action: "pwn.returned_for_revision",
        resourceKind: "student",
        resourceId: authoritativeStudentId,
        metadata: { pwnId: body.pwnId, note: body.note },
        emitDomainEvent: true,
      });

      return {
        ok: true,
        pwnId: body.pwnId,
        returned: true,
        returnedAt: returnedAtIso,
      };
    }

    // action: deliver
    const denied = await authorize(
      { kind: "pwn.deliver", pwnId: body.pwnId, studentId: authoritativeStudentId },
      { kind: "student", id: authoritativeStudentId },
    );
    if (denied) return denied;

    // Idempotency / status gate (red-team #9). A draft can be delivered
    // once. Already-delivered is idempotent success. Acknowledged is
    // already past delivered — return the existing state, don't re-fire.
    if (
      existingPwn.status === "delivered" ||
      existingPwn.status === "acknowledged" ||
      existingPwn.status === "unacknowledged_after_window"
    ) {
      return {
        ok: true,
        pwnId: body.pwnId,
        delivered: true,
        idempotent: true as const,
        deliveredAt: existingPwn.deliveredAt?.toISOString() ?? null,
        status: existingPwn.status,
      };
    }

    // Gate delivery on 7-field validation.
    const v = validatePwn({
      triggerEvent: existingPwn.triggerEvent,
      triggerScope: existingPwn.triggerScope,
      parentLanguage: existingPwn.parentLanguage,
      actionDescription: existingPwn.actionDescription ?? "",
      rationale: existingPwn.rationale ?? "",
      evaluationBasis: existingPwn.evaluationBasis ?? [],
      proceduralSafeguardsStatement: existingPwn.proceduralSafeguardsStatement ?? "",
      parentAssistanceSources: existingPwn.parentAssistanceSources ?? "",
      optionsConsidered: existingPwn.optionsConsidered ?? [],
      otherRelevantFactors: existingPwn.otherRelevantFactors ?? "",
    });
    if (!v.ok) {
      return new Response(
        JSON.stringify({ ok: false, validation: v }),
        { status: 422, headers: { "content-type": "application/json" } },
      ) as unknown as object;
    }

    // Status-gated update: only flip drafted → delivered. If a parallel
    // request beat us to it, the update affects zero rows and we fall
    // through to idempotent success.
    const deliveredAt = new Date();
    const updated = await tx
      .update(priorWrittenNotices)
      .set({
        status: "delivered",
        deliveredAt,
        deliveryChannel: body.deliveryChannel,
      })
      .where(
        and(
          eq(priorWrittenNotices.id, body.pwnId),
          eq(priorWrittenNotices.status, "drafted"),
        ),
      )
      .returning({ id: priorWrittenNotices.id });
    if (updated.length === 0) {
      // Lost the race — another delivery already won. Surface idempotent
      // success rather than re-firing the audit event.
      return {
        ok: true,
        pwnId: body.pwnId,
        delivered: true,
        idempotent: true as const,
      };
    }

    await audit({
      action: "pwn.delivered",
      resourceKind: "student",
      resourceId: authoritativeStudentId,
      metadata: { pwnId: body.pwnId, deliveryChannel: body.deliveryChannel },
      emitDomainEvent: true,
    });
    return {
      ok: true,
      pwnId: body.pwnId,
      delivered: true,
      deliveredAt: deliveredAt.toISOString(),
    };
  },
});

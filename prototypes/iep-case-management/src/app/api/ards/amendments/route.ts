import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { withWriteRoute } from "@/lib/api/with-write-route";
import { ardDecisions, ieps, iepVersions, meetings } from "@/db/schema";
import {
  AMENDMENT_FIELD_KINDS,
  fieldKindLabel,
  pwnScopeFor,
  validateAmendmentScope,
} from "@/lib/ard/amendment-scope";

/**
 * Cluster 4 / OBL-020 — record an amendment without a meeting.
 *
 * The wizard re-runs `validateAmendmentScope` on the client for the live
 * checks panel, but the policy boundary is here. A client that strips the
 * disabled attribute and POSTs anyway gets the same 422.
 *
 * Persistence is two writes: a synthetic `meetings` row with
 * `subtype: "amendment_without_meeting"` (no scheduledAt/heldAt, metadata
 * `synthetic: true` for downstream queue filtering), and an `ardDecisions`
 * row that carries the narrative + PWN handoff routing.
 */
const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    studentId: z.string().uuid(),
    iepVersionId: z.string().uuid(),
    fieldKind: z.enum(AMENDMENT_FIELD_KINDS),
    description: z
      .string()
      .transform((s) => s.trim())
      .refine((s) => s.length >= 20, "Describe the change in 20+ characters"),
  }),
]);

export const POST = withWriteRoute({
  schema: bodySchema,
  async handler({ tx, body, persona, tenantId, authorize, audit }) {
    // Resolve the IEP version + its parent IEP first; trust the row, not
    // the client. Two writes hang off the row's authoritative studentId.
    const [version] = await tx
      .select({
        id: iepVersions.id,
        iepId: iepVersions.iepId,
        approvalState: iepVersions.approvalState,
      })
      .from(iepVersions)
      .where(
        and(
          eq(iepVersions.tenantId, tenantId),
          eq(iepVersions.id, body.iepVersionId),
        ),
      )
      .limit(1);
    if (!version) {
      return new Response(
        JSON.stringify({ ok: false, reason: "iep version not found" }),
        { status: 404, headers: { "content-type": "application/json" } },
      ) as unknown as object;
    }
    const [iep] = await tx
      .select({ id: ieps.id, studentId: ieps.studentId })
      .from(ieps)
      .where(and(eq(ieps.tenantId, tenantId), eq(ieps.id, version.iepId)))
      .limit(1);
    if (!iep || iep.studentId !== body.studentId) {
      return new Response(
        JSON.stringify({
          ok: false,
          reason: "studentId mismatch with iep version",
        }),
        { status: 403, headers: { "content-type": "application/json" } },
      ) as unknown as object;
    }
    if (version.approvalState !== "effective") {
      return new Response(
        JSON.stringify({
          ok: false,
          reason: `IEP version is ${version.approvalState} — only an effective version can be amended`,
        }),
        { status: 409, headers: { "content-type": "application/json" } },
      ) as unknown as object;
    }

    const denied = await authorize(
      {
        kind: "ard.amendment.record",
        studentId: iep.studentId,
        iepVersionId: version.id,
      },
      { kind: "student", id: iep.studentId },
    );
    if (denied) return denied;

    // Re-run the scope validator server-side. The client's pass doesn't
    // matter — the regulation is enforced here.
    const scope = validateAmendmentScope({
      iepVersionId: version.id,
      fieldKind: body.fieldKind,
      description: body.description,
    });
    if (!scope.ok) {
      return new Response(
        JSON.stringify({ ok: false, checks: scope.checks, blocked: scope.blocked }),
        { status: 422, headers: { "content-type": "application/json" } },
      ) as unknown as object;
    }

    const pwnScope = pwnScopeFor(body.fieldKind);
    const kindLabel = fieldKindLabel(body.fieldKind);

    // Synthetic meeting row. meetingType=amendment is the legacy
    // discriminator; subtype=amendment_without_meeting is the ADR-0003
    // gate that downstream xstate guards key off. No scheduledAt/heldAt;
    // metadata.synthetic flags this row out of prep queues.
    const [meeting] = await tx
      .insert(meetings)
      .values({
        tenantId,
        studentId: iep.studentId,
        meetingType: "amendment",
        subtype: "amendment_without_meeting",
        organizerPersonId: persona.personId,
        metadata: {
          synthetic: true,
          source: "amendment-wizard",
          iepVersionId: version.id,
          fieldKind: body.fieldKind,
        },
      })
      .returning({ id: meetings.id });

    const [decision] = await tx
      .insert(ardDecisions)
      .values({
        tenantId,
        meetingId: meeting.id,
        kind: `amendment.${body.fieldKind}`,
        narrative: body.description,
        pwnTriggerEvent: "propose_change",
        pwnTriggerScope: pwnScope,
        recordedByPersonId: persona.personId,
        metadata: {
          source: "amendment-wizard",
          iepVersionId: version.id,
          fieldKind: body.fieldKind,
          fieldKindLabel: kindLabel,
        },
      })
      .returning({ id: ardDecisions.id });

    const { auditId } = await audit({
      action: "ard.amendment_recorded",
      resourceKind: "student",
      resourceId: iep.studentId,
      after: {
        ardDecisionId: decision.id,
        meetingId: meeting.id,
        iepVersionId: version.id,
        fieldKind: body.fieldKind,
        pwnScope,
      },
      metadata: {
        ardDecisionId: decision.id,
        meetingId: meeting.id,
        iepVersionId: version.id,
        fieldKind: body.fieldKind,
        pwnScope,
      },
      emitDomainEvent: true,
    });

    return {
      ok: true,
      ardDecisionId: decision.id,
      meetingId: meeting.id,
      pwnHandoff: {
        studentId: iep.studentId,
        trigger: "propose_change",
        scope: pwnScope,
      },
      auditId,
    };
  },
});

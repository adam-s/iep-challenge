import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { withWriteRoute } from "@/lib/api/with-write-route";
import { graphEdges, persons, students } from "@/db/schema";

/**
 * Cluster 8 / OBL-046 — appoint a surrogate parent per §300.519.
 *
 * Admin-only. Creates a fresh `persons` row for the appointee and inserts
 * an `IS_LEGAL_PARTY_FOR` edge with `metadata.partyType = "surrogate_parent"`
 * plus the §300.519 trigger. All downstream family-persona gates already
 * trust IS_LEGAL_PARTY_FOR — once this edge is in place the appointee can
 * respond to consent, acknowledge PWNs, see disclosures, request records.
 */

const TRIGGERS = [
  "no_parent_identifiable",
  "parent_not_locatable",
  "ward_of_state",
  "unaccompanied_homeless_youth",
] as const;

const bodySchema = z.object({
  studentId: z.string().uuid(),
  appointeeName: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length >= 2, "Appointee name required (2+ characters)"),
  appointeeEmail: z.string().email().optional(),
  appointeeLanguage: z.string().min(2).max(5).optional(),
  trigger: z.enum(TRIGGERS),
  effectiveDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  notes: z.string().optional(),
});

export const POST = withWriteRoute({
  schema: bodySchema,
  async handler({ tx, body, persona, tenantId, authorize, audit }) {
    const [student] = await tx
      .select({ id: students.id, legalName: students.legalName })
      .from(students)
      .where(
        and(eq(students.tenantId, tenantId), eq(students.id, body.studentId)),
      )
      .limit(1);
    if (!student) {
      return new Response(
        JSON.stringify({ ok: false, reason: "student not found" }),
        { status: 404, headers: { "content-type": "application/json" } },
      ) as unknown as object;
    }

    const denied = await authorize(
      { kind: "surrogate.appoint", studentId: student.id },
      { kind: "student", id: student.id },
    );
    if (denied) return denied;

    const startAt = body.effectiveDate
      ? new Date(body.effectiveDate + "T00:00:00Z")
      : new Date();

    // Fresh persons row per appointment (no upsert — see plan risks).
    const [appointee] = await tx
      .insert(persons)
      .values({
        tenantId,
        displayName: body.appointeeName,
        email: body.appointeeEmail ?? null,
        preferredLanguage: body.appointeeLanguage ?? "en",
        status: "active",
        metadata: { source: "surrogate-appointment" },
      })
      .returning({ id: persons.id });

    const [edge] = await tx
      .insert(graphEdges)
      .values({
        tenantId,
        predicate: "IS_LEGAL_PARTY_FOR",
        subjectKind: "person",
        subjectId: appointee.id,
        objectKind: "student",
        objectId: student.id,
        startAt,
        endAt: null,
        derived: false,
        sourceBasis: "manual",
        metadata: {
          partyType: "surrogate_parent",
          trigger: body.trigger,
          appointedByAdminPersonId: persona.personId,
          appointedAt: new Date().toISOString(),
          notes: body.notes,
        },
      })
      .returning({ id: graphEdges.id });

    const { auditId } = await audit({
      action: "surrogate.appointed",
      resourceKind: "student",
      resourceId: student.id,
      after: {
        appointeePersonId: appointee.id,
        partyType: "surrogate_parent",
        trigger: body.trigger,
        effectiveAt: startAt.toISOString(),
      },
      metadata: {
        studentId: student.id,
        appointeePersonId: appointee.id,
        edgeId: edge.id,
        trigger: body.trigger,
      },
      emitDomainEvent: true,
    });

    return {
      ok: true,
      appointeePersonId: appointee.id,
      edgeId: edge.id,
      auditId,
    };
  },
});

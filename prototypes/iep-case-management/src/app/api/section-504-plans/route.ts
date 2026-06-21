import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { withWriteRoute } from "@/lib/api/with-write-route";
import { section504Plans, students } from "@/db/schema";
import {
  nextAnnualReviewDate,
  nextReevaluationDate,
  validatePlanForFinalization,
} from "@/lib/section-504";
import { requires504Workflow } from "@/lib/eligibility";

const accommodationSchema = z.object({
  description: z.string().min(1),
  setting: z.string().optional(),
  frequency: z.string().optional(),
  responsiblePartyId: z.string().uuid().optional(),
});
const committeeSchema = z.object({
  personId: z.string().uuid(),
  role: z.string().optional(),
});

const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    studentId: z.string().uuid(),
    handicapBasis: z.string().min(1),
    majorLifeActivityLimited: z.string().min(1),
    accommodations: z.array(accommodationSchema).min(1),
    placementCommittee: z.array(committeeSchema).min(2),
    effectiveAt: z.string(),
    coordinatorPersonId: z.string().uuid().optional(),
    reevaluationCadenceYears: z.number().int().min(1).max(5).optional(),
  }),
  z.object({
    action: z.literal("finalize"),
    planId: z.string().uuid(),
    studentId: z.string().uuid(),
  }),
]);

export const POST = withWriteRoute({
  schema: bodySchema,
  async handler({ tx, body, tenantId, authorize, audit }) {
    if (body.action === "create") {
      const denied = await authorize(
        { kind: "section_504_plan.create", studentId: body.studentId },
        { kind: "student", id: body.studentId },
      );
      if (denied) return denied;

      // Eligibility-type routing gate.
      const [student] = await tx
        .select({
          eligibilityType: students.eligibilityType,
          suspectedDisabilityFlag: students.suspectedDisabilityFlag,
        })
        .from(students)
        .where(eq(students.id, body.studentId))
        .limit(1);
      if (!student) {
        return new Response(JSON.stringify({ ok: false, reason: "student not found" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        }) as unknown as object;
      }
      if (!requires504Workflow(student)) {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: `student eligibility (${student.eligibilityType}) does not route to §504 plan workflow`,
          }),
          { status: 422, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      const validation = validatePlanForFinalization({
        studentId: body.studentId,
        handicapBasis: body.handicapBasis,
        majorLifeActivityLimited: body.majorLifeActivityLimited,
        accommodations: body.accommodations,
        placementCommittee: body.placementCommittee,
        effectiveAt: body.effectiveAt,
        coordinatorPersonId: body.coordinatorPersonId,
      });
      if (!validation.ok) {
        return new Response(
          JSON.stringify({ ok: false, validation }),
          { status: 422, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      const reevalDue = nextReevaluationDate({
        effectiveAt: body.effectiveAt,
        cadenceYears: body.reevaluationCadenceYears,
      });
      const annualDue = nextAnnualReviewDate({ effectiveAt: body.effectiveAt });

      const [row] = await tx
        .insert(section504Plans)
        .values({
          tenantId,
          studentId: body.studentId,
          handicapBasis: body.handicapBasis,
          majorLifeActivityLimited: body.majorLifeActivityLimited,
          accommodations: body.accommodations,
          placementCommittee: body.placementCommittee,
          effectiveAt: body.effectiveAt,
          nextReevaluationDueAt: reevalDue,
          nextAnnualReviewAt: annualDue,
          coordinatorPersonId: body.coordinatorPersonId,
        })
        .returning({ id: section504Plans.id });

      await audit({
        action: "section_504_plan.created",
        resourceKind: "student",
        resourceId: body.studentId,
        metadata: { planId: row.id, nextReevaluationDueAt: reevalDue },
        emitDomainEvent: true,
      });
      return { ok: true, planId: row.id, nextReevaluationDueAt: reevalDue };
    }

    // action: finalize (snapshot/lock — simply records the audit)
    const denied = await authorize(
      {
        kind: "section_504_plan.finalize",
        planId: body.planId,
        studentId: body.studentId,
      },
      { kind: "student", id: body.studentId },
    );
    if (denied) return denied;
    const [plan] = await tx
      .select()
      .from(section504Plans)
      .where(
        and(
          eq(section504Plans.id, body.planId),
          eq(section504Plans.studentId, body.studentId),
        ),
      )
      .limit(1);
    if (!plan) {
      return new Response(JSON.stringify({ ok: false, reason: "plan not found" }), {
        status: 404,
        headers: { "content-type": "application/json" },
      }) as unknown as object;
    }
    await audit({
      action: "section_504_plan.finalized",
      resourceKind: "student",
      resourceId: body.studentId,
      metadata: { planId: body.planId },
      emitDomainEvent: true,
    });
    return { ok: true, planId: body.planId };
  },
});

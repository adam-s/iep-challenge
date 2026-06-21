import { section504CreateSchema } from "@iep/domain/forms";
import {
  nextAnnualReviewDate,
  nextReevaluationDate,
  validatePlanForFinalization,
  type Section504Accommodation,
  type Section504CommitteeMember,
} from "@iep/domain/section504";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition, Result } from "../types";

// §504 plan creation (OBL-063 / OBL-064 / decision-0006). The placement
// committee meeting decides eligibility; this action opens the plan.

type Section504CreatedServices = Pick<
  Services,
  "db" | "audit" | "section504" | "directory"
>;

type Section504CreatedOutput = {
  planId: string;
  studentId: string;
  handicapBasis: string;
  majorLifeActivityLimited: string;
  accommodationCount: number;
  committeeSize: number;
  effectiveAt: string;
};

export const section504CreatedMutation: MutationDefinition<
  typeof section504CreateSchema,
  Section504CreatedOutput,
  Section504CreatedServices
> = {
  name: "section_504.plan.create",
  schema: section504CreateSchema,
  policy: ["administrator"],

  validate: (input): Result<void> => {
    const accommodations = filterAccommodations(input.accommodations);
    const placementCommittee = filterCommittee(input.placementCommittee);
    const v = validatePlanForFinalization({
      studentId: input.studentId,
      handicapBasis: input.handicapBasis,
      majorLifeActivityLimited: input.majorLifeActivityLimited,
      accommodations,
      placementCommittee,
      effectiveAt: input.effectiveAt,
    });
    if (!v.ok) return { ok: false, error: v.reasons[0] };
    return { ok: true, data: undefined };
  },

  mutate: async (tx, services, input, persona) => {
    const accommodations = filterAccommodations(input.accommodations);
    const placementCommittee = filterCommittee(input.placementCommittee);

    // Refuse committee members + coordinator that don't correspond to a
    // real user row. zod validates the UUID *shape* but the rights
    // pipeline downstream reads these IDs as real people.
    const referencedIds = new Set<string>(
      placementCommittee.map((m) => m.personId),
    );
    if (input.coordinatorPersonId) {
      referencedIds.add(input.coordinatorPersonId);
    }
    if (referencedIds.size > 0) {
      const known = await services.directory.listUsersById(
        tx,
        Array.from(referencedIds),
      );
      const knownIds = new Set(known.map((u) => u.id));
      for (const id of referencedIds) {
        if (!knownIds.has(id)) {
          throw new Error("One of the committee members is not a known user.");
        }
      }
    }

    await services.section504.acquireStudentLock(tx, input.studentId);
    const existing = await services.section504.getActiveForStudent(
      tx,
      input.studentId,
    );
    if (existing) {
      throw new Error("This student already has a §504 plan on file.");
    }
    const plan = await services.section504.create(tx, {
      studentId: input.studentId,
      handicapBasis: input.handicapBasis,
      majorLifeActivityLimited: input.majorLifeActivityLimited,
      accommodations,
      placementCommittee,
      effectiveAt: input.effectiveAt,
      nextAnnualReviewAt: nextAnnualReviewDate({
        effectiveAt: input.effectiveAt,
      }),
      nextReevaluationDueAt: nextReevaluationDate({
        effectiveAt: input.effectiveAt,
        cadenceYears: input.reevaluationCadenceYears,
      }),
      ...(input.coordinatorPersonId
        ? { coordinatorPersonId: input.coordinatorPersonId }
        : {}),
    });
    return {
      planId: plan.id,
      studentId: input.studentId,
      handicapBasis: plan.handicapBasis,
      majorLifeActivityLimited: plan.majorLifeActivityLimited,
      accommodationCount: accommodations.length,
      committeeSize: placementCommittee.length,
      effectiveAt: plan.effectiveAt,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "section_504.plan.create",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: {
        planId: output.planId,
        handicapBasis: output.handicapBasis,
        majorLifeActivityLimited: output.majorLifeActivityLimited,
        accommodationCount: output.accommodationCount,
        committeeSize: output.committeeSize,
        effectiveAt: output.effectiveAt,
      },
      after: { planId: output.planId },
    },
  ],
};

function filterAccommodations(
  rows: Array<{
    description: string;
    setting?: string;
    frequency?: string;
    responsiblePartyId?: string;
  }>,
): Section504Accommodation[] {
  return rows
    .filter((a) => a.description.length > 0)
    .map((a) => ({
      description: a.description,
      ...(a.setting ? { setting: a.setting } : {}),
      ...(a.frequency ? { frequency: a.frequency } : {}),
      ...(a.responsiblePartyId ? { responsiblePartyId: a.responsiblePartyId } : {}),
    }));
}

function filterCommittee(
  rows: Array<{ personId: string; role?: string }>,
): Section504CommitteeMember[] {
  return rows
    .filter((m) => m.personId.length > 0)
    .map((m) => ({ personId: m.personId, ...(m.role ? { role: m.role } : {}) }));
}

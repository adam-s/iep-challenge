import { viSupplementUpsertSchema } from "@iep/domain/forms";
import {
  VI_ECC_AREAS,
  VI_EVALUATIONS,
  type ViEccArea,
  type ViEvaluation,
  type ViSupplement,
  validateViSupplement,
} from "@iep/domain/supplements";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Enforces OBL-026 — TEC §30.002(f) + 19 TAC §89.1055(d) VI supplement:
// 4 evaluations + 9 ECC areas + braille-default-required with
// evidence-backed exemption (validateViSupplement enforces).

type ViUpsertedServices = Pick<
  Services,
  "db" | "audit" | "supplements" | "transitions" | "rights"
>;

type ViUpsertedOutput = {
  studentId: string;
  iepId: string;
  before: ViSupplement | null;
  after: ViSupplement;
  validationOk: boolean;
  missingEvaluations: ViEvaluation[];
  missingEccAreas: ViEccArea[];
  brailleExemptionIncomplete: boolean;
};

export const viSupplementUpsertedMutation: MutationDefinition<
  typeof viSupplementUpsertSchema,
  ViUpsertedOutput,
  ViUpsertedServices
> = {
  name: "iep.vi_supplement.upsert",
  schema: viSupplementUpsertSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, input.studentId)) {
        throw new Error("forbidden");
      }
    }

    const evaluationsCompleted = Object.fromEntries(
      VI_EVALUATIONS.map((e) => [e, !!input.evaluationsCompleted[e]]),
    ) as Record<ViEvaluation, boolean>;
    const eccAreasAddressed = Object.fromEntries(
      VI_ECC_AREAS.map((a) => [a, !!input.eccAreasAddressed[a]]),
    ) as Record<ViEccArea, boolean>;

    const next: ViSupplement = {
      evaluationsCompleted,
      eccAreasAddressed,
      brailleStatus: input.brailleStatus,
      ...(input.brailleStatus === "exempted_by_ard"
        ? {
            brailleExemptionRationale: input.brailleExemptionRationale?.trim(),
            brailleExemptionEvidenceRef: input.brailleExemptionEvidenceRef?.trim(),
          }
        : {}),
      recordedAt: new Date().toISOString(),
      recordedByPersonId: persona.personId,
    };
    const validation = validateViSupplement(next);

    await services.supplements.acquireIepLock(tx, input.iepId);
    const iep = await services.transitions.getIepById(tx, input.iepId);
    if (!iep) throw new Error("IEP not found");
    if (iep.studentId !== input.studentId) {
      throw new Error("IEP does not belong to this student");
    }
    const before = await services.supplements.getViForIep(tx, input.iepId);
    const updated = await services.supplements.upsertViForIep(
      tx,
      input.iepId,
      next,
    );
    if (!updated) throw new Error("update failed");

    return {
      studentId: input.studentId,
      iepId: input.iepId,
      before: before ?? null,
      after: next,
      validationOk: validation.ok,
      missingEvaluations: validation.missingEvaluations,
      missingEccAreas: validation.missingEccAreas,
      brailleExemptionIncomplete: validation.brailleExemptionIncomplete,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "iep.vi_supplement.upsert",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: {
        iepId: output.iepId,
        missingEvaluations: output.missingEvaluations,
        missingEccAreas: output.missingEccAreas,
        brailleStatus: output.after.brailleStatus,
        brailleExemptionIncomplete: output.brailleExemptionIncomplete,
        ok: output.validationOk,
      },
      before: output.before,
      after: output.after,
    },
  ],
};

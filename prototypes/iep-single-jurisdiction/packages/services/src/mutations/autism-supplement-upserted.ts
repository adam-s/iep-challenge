import { autismSupplementUpsertSchema } from "@iep/domain/forms";
import {
  AUTISM_STRATEGIES,
  type AutismStrategy,
  type AutismSupplement,
  validateAutismSupplement,
} from "@iep/domain/supplements";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Enforces OBL-025 — 19 TAC §89.1055(g)–(h) autism supplement; each of
// the 11 strategies must be considered, and any not-included strategy
// requires a §89.1055(h) rationale (validateAutismSupplement enforces).

type AutismUpsertedServices = Pick<
  Services,
  "db" | "audit" | "supplements" | "transitions" | "rights"
>;

type AutismUpsertedOutput = {
  studentId: string;
  iepId: string;
  before: AutismSupplement | null;
  after: AutismSupplement;
  validationOk: boolean;
  unconsidered: AutismStrategy[];
  missingRationales: AutismStrategy[];
};

export const autismSupplementUpsertedMutation: MutationDefinition<
  typeof autismSupplementUpsertSchema,
  AutismUpsertedOutput,
  AutismUpsertedServices
> = {
  name: "iep.autism_supplement.upsert",
  schema: autismSupplementUpsertSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, input.studentId)) {
        throw new Error("forbidden");
      }
    }

    // Project the payload onto the full strategy enum so we always
    // store the same shape (every strategy present, with explicit
    // default false flags).
    const strategies = Object.fromEntries(
      AUTISM_STRATEGIES.map((s) => {
        const e = input.strategies[s];
        return [
          s,
          {
            considered: !!e?.considered,
            included: !!e?.included,
            ...(e?.rationaleIfNotIncluded?.trim()
              ? { rationaleIfNotIncluded: e.rationaleIfNotIncluded.trim() }
              : {}),
          },
        ];
      }),
    ) as Record<AutismStrategy, AutismSupplement["strategies"][AutismStrategy]>;
    const next: AutismSupplement = {
      strategies,
      recordedAt: new Date().toISOString(),
      recordedByPersonId: persona.personId,
    };
    const validation = validateAutismSupplement(next);

    await services.supplements.acquireIepLock(tx, input.iepId);
    const iep = await services.transitions.getIepById(tx, input.iepId);
    if (!iep) throw new Error("IEP not found");
    if (iep.studentId !== input.studentId) {
      throw new Error("IEP does not belong to this student");
    }
    const before = await services.supplements.getAutismForIep(tx, input.iepId);
    const updated = await services.supplements.upsertAutismForIep(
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
      unconsidered: validation.unconsidered,
      missingRationales: validation.missingRationales,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "iep.autism_supplement.upsert",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: {
        iepId: output.iepId,
        unconsidered: output.unconsidered,
        missingRationales: output.missingRationales,
        ok: output.validationOk,
      },
      before: output.before,
      after: output.after,
    },
  ],
};
